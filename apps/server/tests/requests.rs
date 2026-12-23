//! Request links: who may read what was sent, and how many may send.
//!
//! The helpers below sit outside a `#[test]` body, where `clippy.toml`'s test
//! exemptions do not reach.
#![expect(clippy::expect_used, reason = "test fixtures; see module docs")]

mod common;

use std::{convert::Infallible, slice::from_ref, time::Duration};

use axum::{
    body::{Body, Bytes},
    http::{Method, StatusCode},
};
use common::{
    TestApp, body_json, body_string, expect_status,
    sharing::{
        self, Deposit, JPEG, WEBP, answer, answer_json, ask, call, deposit, finds_nothing,
        places_taken, public_routes, put_thumbnail, refused, register, send_file, text,
    },
};
use futures_util::{StreamExt as _, stream};
use sea_orm::ConnectionTrait as _;
use serde_json::{Value, json};
use time::OffsetDateTime;

#[tokio::test]
async fn a_deposit_is_private_until_published() {
    sharing::a_deposit_is_private_until_published(&TestApp::ready().await, "").await;
}

#[tokio::test]
async fn the_last_place_goes_to_one_sender() {
    sharing::the_last_place_goes_to_one_sender(&TestApp::ready().await, "").await;
}

/// Moves one of a share's dates.
async fn backdate(app: &TestApp, code: &str, column: &str, at: OffsetDateTime) {
    let at = at
        .format(&time::format_description::well_known::Rfc3339)
        .expect("RFC 3339");
    app.state
        .db
        .execute_unprepared(&format!(
            "UPDATE shares SET {column} = '{at}' WHERE code = '{code}'"
        ))
        .await
        .expect("move the date");
}

/// Asserts how many places of a request are taken.
async fn assert_taken(app: &TestApp, owner: &str, request: &str, expected: u64, why: &str) {
    assert_eq!(places_taken(app, owner, request).await, expected, "{why}");
}

// ── who may read a deposit ──────────────────────────────────────────

/// A 404 has other causes: a file is not text, and one kept on disk has no
/// segments. An expired share answers 410 on every route before any of those,
/// to whoever is allowed to know that it exists, so this is the test that would
/// notice a route finding a deposit without asking the gate.
#[tokio::test]
async fn a_deposit_that_expired_says_so_to_its_owner_only() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(&app, &owner, &json!({ "title": "Lake photos" })).await;
    let Deposit { code, .. } = deposit(&app, &request).await;
    backdate(
        &app,
        &code,
        "expires_at",
        OffsetDateTime::now_utc() - time::Duration::HOUR,
    )
    .await;

    for (method, uri) in public_routes(&code) {
        // Judged by its kind first, and drawn for whoever has no session.
        let expected = if uri.ends_with("/raw") {
            StatusCode::BAD_REQUEST
        } else if uri.ends_with("/og.png") {
            StatusCode::NOT_FOUND
        } else {
            StatusCode::GONE
        };
        let response = call(
            &app,
            method.clone(),
            &uri,
            &[("cookie", &owner)],
            Body::empty(),
        )
        .await;
        assert_eq!(response.status(), expected, "{method} {uri}");
    }
    finds_nothing(&app, &code, "a stranger", &[]).await;
}

/// The page is served to anybody, and its tags are written by the server.
#[tokio::test]
async fn the_page_of_a_deposit_describes_nothing() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(&app, &owner, &json!({ "title": "Lake photos" })).await;
    let sent = answer(
        &app,
        Method::POST,
        &format!(
            "/api/v1/shares?request={request}&filename=lake.jpg&title=Regatta&sender_name=Camille"
        ),
        &[],
        JPEG,
        StatusCode::CREATED,
    )
    .await;
    let code = text(&sent, "code");
    let page = async || {
        body_string(expect_status(app.get(&format!("/s/{code}")).await, StatusCode::OK).await).await
    };

    let hidden = page().await;
    for secret in ["Regatta", "lake.jpg", "Camille", "Lake photos"] {
        assert!(!hidden.contains(secret), "`{secret}` is in {hidden}");
    }

    answer_json(
        &app,
        Method::PATCH,
        &format!("/api/v1/shares/{code}"),
        &[("cookie", &owner)],
        &json!({ "publish": true }),
        StatusCode::OK,
    )
    .await;
    assert!(
        page().await.contains("Regatta"),
        "a published one is described like any share"
    );
}

/// A browser downloads through a link, which carries a ticket and no header.
/// The owner's works without their session; it does not make another.
#[tokio::test]
async fn the_owners_ticket_opens_a_deposit_and_issues_no_other() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(&app, &owner, &json!({ "title": "Lake photos" })).await;
    let Deposit { code, .. } = deposit(&app, &request).await;
    let elsewhere = deposit(&app, &request).await;

    let issued = answer(
        &app,
        Method::POST,
        &format!("/api/v1/shares/{code}/unlock"),
        &[("cookie", &owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    let ticket = text(&issued, "ticket");

    for path in ["download?", "preview?file=0&"] {
        let status = app
            .get(&format!("/s/{code}/{path}t={ticket}"))
            .await
            .status();
        // Nobody sent a thumbnail, which is a different 404 checked below.
        let expected = if path.starts_with("download") {
            StatusCode::OK
        } else {
            StatusCode::NOT_FOUND
        };
        assert_eq!(status, expected, "{path}");
    }
    expect_status(
        put_thumbnail(&app, &code, 0, &[("cookie", &owner)], WEBP).await,
        StatusCode::NO_CONTENT,
    )
    .await;
    expect_status(
        app.get(&format!("/s/{code}/preview?file=0&t={ticket}"))
            .await,
        StatusCode::OK,
    )
    .await;

    // For this deposit and no other.
    expect_status(
        app.get(&format!("/s/{}/download?t={ticket}", elsewhere.code))
            .await,
        StatusCode::NOT_FOUND,
    )
    .await;
    expect_status(
        call(
            &app,
            Method::POST,
            &format!("/api/v1/shares/{code}/unlock"),
            &[("x-share-ticket", &ticket)],
            Body::empty(),
        )
        .await,
        StatusCode::NOT_FOUND,
    )
    .await;
}

/// The sender finishes what they started, or takes it back. The deposit is not
/// theirs to look at or to change, and after a day it is out of their hands.
#[tokio::test]
async fn a_senders_token_adds_and_takes_back_for_a_day() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(&app, &owner, &json!({ "title": "Lake photos" })).await;
    let Deposit { code, token } = deposit(&app, &request).await;
    let sender = [("x-share-management-token", token.as_str())];
    let share = format!("/api/v1/shares/{code}");
    let append = async || {
        call(
            &app,
            Method::POST,
            &format!("{share}/files?filename=shore.jpg"),
            &sender,
            JPEG,
        )
        .await
    };

    expect_status(append().await, StatusCode::CREATED).await;
    expect_status(
        put_thumbnail(&app, &code, 1, &sender, WEBP).await,
        StatusCode::NO_CONTENT,
    )
    .await;

    let change = json!({ "publish": true }).to_string();
    let json = [sender[0], ("content-type", "application/json")];
    for (method, uri, body) in [
        (Method::PATCH, share.clone(), change),
        (Method::GET, format!("{share}/manage"), String::new()),
        (Method::GET, format!("{share}/manage/events"), String::new()),
    ] {
        let status = call(&app, method.clone(), &uri, &json, body).await.status();
        assert_eq!(status, StatusCode::NOT_FOUND, "{method} {uri}");
    }

    backdate(
        &app,
        &code,
        "created_at",
        OffsetDateTime::now_utc() - time::Duration::hours(25),
    )
    .await;
    expect_status(append().await, StatusCode::NOT_FOUND).await;
    expect_status(
        put_thumbnail(&app, &code, 0, &sender, WEBP).await,
        StatusCode::NOT_FOUND,
    )
    .await;
    expect_status(
        call(&app, Method::DELETE, &share, &sender, Body::empty()).await,
        StatusCode::NOT_FOUND,
    )
    .await;
}

/// Making the link was the permission, so an instance closed to strangers still
/// takes what they send through one. What a deposit cannot be is refused by
/// name, before anything arrives.
#[tokio::test]
async fn a_deposit_is_a_plain_file_and_needs_no_anonymous_uploads() {
    let app = TestApp::with_config(|config| config.features.anonymous_upload = false).await;
    let owner = register(&app, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({ "title": "Lake photos", "max_deposits": 1 }),
    )
    .await;
    let through = format!("/api/v1/shares?request={request}&filename=lake.jpg");

    for parameter in ["max_uses=1", "expires_in_hours=1", "encryption=link"] {
        let uri = format!("{through}&{parameter}");
        expect_status(
            call(&app, Method::POST, &uri, &[], JPEG).await,
            StatusCode::BAD_REQUEST,
        )
        .await;
    }
    expect_status(
        call(
            &app,
            Method::POST,
            &through,
            &[("x-share-password", "4271")],
            JPEG,
        )
        .await,
        StatusCode::BAD_REQUEST,
    )
    .await;
    assert_taken(&app, &owner, &request, 0, "none of those was a deposit").await;

    let sent = deposit(&app, &request).await;
    let theirs = answer(
        &app,
        Method::GET,
        "/api/v1/shares",
        &[("cookie", &owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(theirs["data"][0]["code"], sent.code);
    assert_eq!(theirs["data"][0]["request"]["code"], request);
    assert_eq!(theirs["data"][0]["private"], true);
}

// ── places ──────────────────────────────────────────────────────────

/// The only place, so an upload that kept it would refuse the next sender.
async fn asks_once(app: &TestApp) -> (String, String) {
    let owner = register(app, "owner").await;
    let request = ask(
        app,
        &owner,
        &json!({ "title": "One of you", "max_deposits": 1, "max_file_bytes": 64 }),
    )
    .await;
    (owner, request)
}

/// Opens a resumable session through a request link.
async fn open_session(app: &TestApp, request: &str, length: &str) -> axum::response::Response {
    call(
        app,
        Method::POST,
        &format!("/api/v1/uploads?request={request}&filename=lake.jpg"),
        &[("upload-length", length)],
        Body::empty(),
    )
    .await
}

#[tokio::test]
async fn a_refused_upload_gives_its_place_back() {
    let app = TestApp::ready().await;
    let (owner, request) = asks_once(&app).await;

    let cut_short = Body::from_stream(stream::iter([
        Ok(Bytes::from_static(JPEG)),
        Err(std::io::Error::other("the connection went")),
    ]));
    for (what, body, status) in [
        ("empty", Body::empty(), StatusCode::BAD_REQUEST),
        (
            "too large",
            Body::from(vec![7_u8; 65]),
            StatusCode::PAYLOAD_TOO_LARGE,
        ),
        ("cut short", cut_short, StatusCode::BAD_REQUEST),
    ] {
        let response = send_file(&app, &request, body).await;
        assert_eq!(response.status(), status, "{what}");
        assert_taken(&app, &owner, &request, 0, what).await;
    }
    expect_status(
        open_session(&app, &request, "65").await,
        StatusCode::PAYLOAD_TOO_LARGE,
    )
    .await;
    assert_taken(&app, &owner, &request, 0, "a session too large to open").await;

    deposit(&app, &request).await;
    refused(
        send_file(&app, &request, JPEG).await,
        StatusCode::GONE,
        "request_full",
    )
    .await;
}

/// A closed tab. The handler is dropped where it stands, so nothing written
/// after the upload gets to run.
#[tokio::test]
async fn a_sender_who_leaves_gives_their_place_back() {
    let app = TestApp::ready().await;
    let (owner, request) = asks_once(&app).await;

    let endless =
        stream::iter([Ok::<_, Infallible>(Bytes::from_static(JPEG))]).chain(stream::pending());
    let left = tokio::time::timeout(
        Duration::from_millis(500),
        send_file(&app, &request, Body::from_stream(endless)),
    )
    .await;
    assert!(left.is_err(), "the upload was still under way");

    // Given back in a task of its own, since dropping cannot wait.
    for _ in 0..100 {
        if places_taken(&app, &owner, &request).await == 0 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    deposit(&app, &request).await;
}

/// The place is taken when the session opens, so nobody is told "full" after an
/// hour of sending. One that is never finished gives it back with the sweep,
/// once, and leaves the finished ones theirs.
#[tokio::test]
async fn an_abandoned_session_gives_its_place_back_once() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({ "title": "Two of you", "max_deposits": 2 }),
    )
    .await;
    deposit(&app, &request).await;
    expect_status(
        open_session(&app, &request, "1024").await,
        StatusCode::CREATED,
    )
    .await;
    refused(
        send_file(&app, &request, JPEG).await,
        StatusCode::GONE,
        "request_full",
    )
    .await;

    // Past the session's life, well within the request's.
    let later = OffsetDateTime::now_utc() + time::Duration::hours(30);
    for pass in ["the first pass", "the second pass"] {
        tessera_server::maintenance::sweep_once(&app.state, later).await;
        assert_taken(&app, &owner, &request, 1, pass).await;
    }
    deposit(&app, &request).await;
}

/// A finished session is a deposit like any other, and its place is not given
/// back when the session's own row goes.
#[tokio::test]
async fn a_finished_session_keeps_its_place() {
    let app = TestApp::ready().await;
    let (owner, request) = asks_once(&app).await;
    let length = JPEG.len().to_string();
    let session = body_json(
        expect_status(
            open_session(&app, &request, &length).await,
            StatusCode::CREATED,
        )
        .await,
    )
    .await;
    let share = answer(
        &app,
        Method::PATCH,
        &format!("/api/v1/uploads/{}", text(&session, "id")),
        &[
            ("content-type", "application/offset+octet-stream"),
            ("upload-offset", "0"),
            ("x-upload-token", &text(&session, "token")),
        ],
        JPEG,
        StatusCode::CREATED,
    )
    .await;
    assert_eq!(share["private"], Value::Bool(true));
    finds_nothing(&app, &text(&share, "code"), "a stranger", &[]).await;

    tessera_server::maintenance::sweep_once(
        &app.state,
        OffsetDateTime::now_utc() + time::Duration::hours(30),
    )
    .await;
    assert_taken(&app, &owner, &request, 1, "it became a deposit").await;
}

/// The client does this when the second of ten photos fails. Doing it twice is
/// not two places, and the owner tidying up does not reopen the link.
#[tokio::test]
async fn taking_a_deposit_back_frees_its_place_once() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({ "title": "Two of you", "max_deposits": 2 }),
    )
    .await;
    let kept = deposit(&app, &request).await;
    let taken_back = deposit(&app, &request).await;

    let share = format!("/api/v1/shares/{}", taken_back.code);
    let sender = [("x-share-management-token", taken_back.token.as_str())];
    for status in [StatusCode::NO_CONTENT, StatusCode::NOT_FOUND] {
        expect_status(
            call(&app, Method::DELETE, &share, &sender, Body::empty()).await,
            status,
        )
        .await;
        assert_taken(&app, &owner, &request, 1, "one went back").await;
    }
    deposit(&app, &request).await;

    expect_status(
        call(
            &app,
            Method::DELETE,
            &format!("/api/v1/shares/{}", kept.code),
            &[("cookie", &owner)],
            Body::empty(),
        )
        .await,
        StatusCode::NO_CONTENT,
    )
    .await;
    assert_taken(&app, &owner, &request, 2, "it was answered all the same").await;
}

/// The codes a listing of shares gives for `query`.
async fn listed(app: &TestApp, owner: &str, query: &str) -> Vec<String> {
    let page = answer(
        app,
        Method::GET,
        &format!("/api/v1/shares{query}"),
        &[("cookie", owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    let codes: Vec<String> = page
        .get("data")
        .and_then(Value::as_array)
        .expect("a page")
        .iter()
        .map(|share| text(share, "code"))
        .collect();
    let total = page.pointer("/meta/total").and_then(Value::as_u64);
    assert_eq!(total, u64::try_from(codes.len()).ok(), "{query}: the total");
    codes
}

/// How many deposits of a request its owner has yet to open.
async fn unopened(app: &TestApp, owner: &str, request: &str) -> u64 {
    let page = answer(
        app,
        Method::GET,
        "/api/v1/requests",
        &[("cookie", owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    page.get("data")
        .and_then(Value::as_array)
        .expect("a page")
        .iter()
        .find(|row| text(row, "code") == request)
        .and_then(|row| row.get("unopened_count")?.as_u64())
        .expect("the request and its count")
}

#[tokio::test]
async fn what_was_received_is_listed_apart_from_what_was_shared() {
    let app = TestApp::ready().await;
    let owner = register(&app, "camille").await;
    let first = ask(&app, &owner, &json!({ "title": "Photos" })).await;
    let second = ask(&app, &owner, &json!({ "title": "Invoices" })).await;
    let photo = deposit(&app, &first).await.code;
    let invoice = deposit(&app, &second).await.code;
    let own = text(
        &body_json(
            expect_status(
                call(
                    &app,
                    Method::POST,
                    "/api/v1/shares?filename=mine.jpg",
                    &[("cookie", owner.as_str())],
                    JPEG,
                )
                .await,
                StatusCode::CREATED,
            )
            .await,
        )
        .await,
        "code",
    );

    assert_eq!(listed(&app, &owner, "").await.len(), 3);
    assert_eq!(
        listed(&app, &owner, "?received=false").await,
        from_ref(&own)
    );
    assert_eq!(
        listed(&app, &owner, "?received=true").await,
        [invoice.clone(), photo.clone()]
    );
    assert_eq!(
        listed(&app, &owner, &format!("?request={first}")).await,
        from_ref(&photo)
    );

    // Somebody else's request is no request at all.
    let other = register(&app, "noor").await;
    let refused = call(
        &app,
        Method::GET,
        &format!("/api/v1/shares?request={first}"),
        &[("cookie", other.as_str())],
        Body::empty(),
    )
    .await;
    assert_eq!(refused.status(), StatusCode::NOT_FOUND);

    // Without its request, a deposit is still something received.
    let deleted = call(
        &app,
        Method::DELETE,
        &format!("/api/v1/requests/{first}"),
        &[("cookie", owner.as_str())],
        Body::empty(),
    )
    .await;
    assert_eq!(deleted.status(), StatusCode::NO_CONTENT);
    assert_eq!(
        listed(&app, &owner, "?received=false").await,
        from_ref(&own)
    );
    assert_eq!(
        listed(&app, &owner, "?received=true").await,
        [invoice, photo]
    );
}

#[tokio::test]
async fn a_deposit_counts_as_new_until_it_is_opened() {
    let app = TestApp::ready().await;
    let owner = register(&app, "camille").await;
    let request = ask(&app, &owner, &json!({ "title": "Photos" })).await;
    let sent = deposit(&app, &request).await;
    deposit(&app, &request).await;
    assert_eq!(unopened(&app, &owner, &request).await, 2);

    let opened = call(
        &app,
        Method::POST,
        &format!("/api/v1/shares/{}/unlock", sent.code),
        &[("cookie", owner.as_str())],
        Body::empty(),
    )
    .await;
    assert_eq!(opened.status(), StatusCode::OK);
    assert_eq!(unopened(&app, &owner, &request).await, 1);
}

// ── what is expected ────────────────────────────────────────────────

/// Each file says which item it is, on the direct path and the resumable one,
/// and the owner sees what is still missing.
#[tokio::test]
async fn a_request_says_which_of_its_items_arrived() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({
            "title": "Papers",
            "items": ["Passport", " Proof of address ", "Passport", "Photo"],
            "accepts": [".PDF", "jpg", "pdf"],
        }),
    )
    .await;
    let described = answer(
        &app,
        Method::GET,
        &format!("/api/v1/requests/{request}"),
        &[],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(
        described["items"],
        json!(["Passport", "Proof of address", "Photo"])
    );
    assert_eq!(described["accepts"], json!(["pdf", "jpg"]));

    let sent = answer(
        &app,
        Method::POST,
        &format!("/api/v1/shares?request={request}&filename=me.jpg&item=Passport"),
        &[],
        JPEG,
        StatusCode::CREATED,
    )
    .await;
    let (code, token) = (text(&sent, "code"), text(&sent, "management_token"));
    let sender = [("x-share-management-token", token.as_str())];
    let opened = answer(
        &app,
        Method::POST,
        &format!("/api/v1/uploads?code={code}&filename=bill.PDF&item=Proof%20of%20address"),
        &[sender[0], ("upload-length", "4")],
        Body::empty(),
        StatusCode::CREATED,
    )
    .await;
    let finished = call(
        &app,
        Method::PATCH,
        &format!("/api/v1/uploads/{}", text(&opened, "id")),
        &[
            ("x-upload-token", text(&opened, "token").as_str()),
            ("upload-offset", "0"),
            ("content-type", "application/offset+octet-stream"),
        ],
        Bytes::from_static(b"%PDF"),
    )
    .await;
    assert!(finished.status().is_success(), "{}", finished.status());

    let received = answer(
        &app,
        Method::GET,
        "/api/v1/requests",
        &[("cookie", &owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(
        received["data"][0]["items"],
        json!([
            { "name": "Passport", "received": true },
            { "name": "Proof of address", "received": true },
            { "name": "Photo", "received": false },
        ])
    );
}

/// Refused by its name, before it takes a place or sends a byte.
#[tokio::test]
async fn a_request_takes_only_what_it_asked_for() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({ "title": "Papers", "items": ["Passport"], "accepts": ["pdf"] }),
    )
    .await;
    let through = format!("request={request}&filename=");
    for route in ["shares", "uploads"] {
        let send = async |rest: &str| {
            call(
                &app,
                Method::POST,
                &format!("/api/v1/{route}?{through}{rest}"),
                &[("upload-length", "4")],
                JPEG,
            )
            .await
        };
        for name in ["lake.jpg", "pdf", "a.pdf.exe"] {
            refused(
                send(name).await,
                StatusCode::UNSUPPORTED_MEDIA_TYPE,
                "request_file_type",
            )
            .await;
        }
        let unknown = send("a.pdf&item=Diploma").await;
        assert_eq!(unknown.status(), StatusCode::BAD_REQUEST);
    }
    assert_taken(&app, &owner, &request, 0, "nothing was let in").await;

    let not_asked = call(
        &app,
        Method::POST,
        "/api/v1/shares?filename=lake.jpg&item=Passport",
        &[("cookie", owner.as_str())],
        JPEG,
    )
    .await;
    assert_eq!(not_asked.status(), StatusCode::BAD_REQUEST);
}
