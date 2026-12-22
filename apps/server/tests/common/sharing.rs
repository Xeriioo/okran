//! Request links, aliases and thumbnails, as the people using them would.
//!
//! The scenarios at the end run against SQLite in the suite each belongs to and
//! against Postgres and MySQL in `backends.rs`. What they protect rests on a
//! conditional update, a unique index and rows deleted together, and only a
//! live server says whether the three dialects agree about those.

use std::fmt::Display;

use axum::{
    body::Body,
    http::{Method, Request, Response, StatusCode, header},
};
use futures_util::future::join_all;
use sea_orm::{ConnectionTrait as _, Statement};
use serde_json::{Value, json};

use super::{Auth, TestApp, body_json, body_string, expect_status, session_cookie};

/// The smallest thing with a WebP's first bytes.
pub(crate) const WEBP: &[u8] = b"RIFF\x04\0\0\0WEBPVP8 ";
/// And a JPEG's.
pub(crate) const JPEG: &[u8] = b"\xFF\xD8\xFF\xE0\0\x10JFIF\0";

/// A code of the right shape that nothing has.
pub(crate) const NOBODYS: &str = "ZZZZZZZZ";

/// Headers a request is sent with.
pub(crate) type Headers<'a> = &'a [(&'a str, &'a str)];

/// Issues a request with the headers given.
pub(crate) async fn call(
    app: &TestApp,
    method: Method,
    uri: &str,
    headers: Headers<'_>,
    body: impl Into<Body>,
) -> Response<Body> {
    let builder = headers.iter().fold(
        Request::builder().method(method).uri(uri),
        |builder, (name, value)| builder.header(*name, *value),
    );
    app.send(builder, body.into()).await
}

/// The same, for a response that has to have `status`, read as JSON.
pub(crate) async fn answer(
    app: &TestApp,
    method: Method,
    uri: &str,
    headers: Headers<'_>,
    body: impl Into<Body>,
    status: StatusCode,
) -> Value {
    body_json(expect_status(call(app, method, uri, headers, body).await, status).await).await
}

/// The same with a JSON body.
pub(crate) async fn answer_json(
    app: &TestApp,
    method: Method,
    uri: &str,
    headers: Headers<'_>,
    body: &Value,
    status: StatusCode,
) -> Value {
    let mut headers = headers.to_vec();
    headers.push(("content-type", "application/json"));
    answer(app, method, uri, &headers, body.to_string(), status).await
}

/// Asserts that a response refuses with this status and this error code.
pub(crate) async fn refused(response: Response<Body>, status: StatusCode, code: &str) {
    let body = body_json(expect_status(response, status).await).await;
    assert_eq!(text(&body, "code"), code, "{body}");
}

/// A string field, or a failure naming the document it is not in.
pub(crate) fn text(value: &Value, key: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or_else(|| panic!("no `{key}` in {value}"))
        .to_owned()
}

/// Registers an account and returns its cookie.
pub(crate) async fn register(app: &TestApp, username: &str) -> String {
    let response = app
        .json(
            Method::POST,
            "/api/v1/auth/register",
            Auth::None,
            &json!({
                "username": username,
                "email": format!("{username}@example.com"),
                "password": "a perfectly adequate passphrase",
            }),
        )
        .await;
    session_cookie(&expect_status(response, StatusCode::CREATED).await)
}

/// Makes a request link and returns its code.
pub(crate) async fn ask(app: &TestApp, owner: &str, body: &Value) -> String {
    let made = answer_json(
        app,
        Method::POST,
        "/api/v1/requests",
        &[("cookie", owner)],
        body,
        StatusCode::CREATED,
    )
    .await;
    text(&made, "code")
}

/// How many places of a request are taken, as its owner sees it.
pub(crate) async fn places_taken(app: &TestApp, owner: &str, request: &str) -> u64 {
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
        .and_then(|row| row.get("deposit_count")?.as_u64())
        .expect("the request and its count")
}

/// Sends one file through a request link.
pub(crate) async fn send_file(
    app: &TestApp,
    request: &str,
    body: impl Into<Body>,
) -> Response<Body> {
    call(
        app,
        Method::POST,
        &format!("/api/v1/shares?request={request}&filename=lake.jpg"),
        &[],
        body,
    )
    .await
}

/// What a sender was left holding.
pub(crate) struct Deposit {
    /// The code of the share it became.
    pub(crate) code: String,
    /// The sender's management token.
    pub(crate) token: String,
}

/// Sends one file through a request link that has to take it.
pub(crate) async fn deposit(app: &TestApp, request: &str) -> Deposit {
    let share =
        body_json(expect_status(send_file(app, request, JPEG).await, StatusCode::CREATED).await)
            .await;
    Deposit {
        code: text(&share, "code"),
        token: text(&share, "management_token"),
    }
}

/// Uploads one file without an account, and returns the share.
pub(crate) async fn upload(
    app: &TestApp,
    query: &str,
    headers: Headers<'_>,
    body: impl Into<Body>,
) -> Value {
    answer(
        app,
        Method::POST,
        &format!("/api/v1/shares{query}"),
        headers,
        body,
        StatusCode::CREATED,
    )
    .await
}

/// Changes a share on the strength of its management token.
pub(crate) async fn change(
    app: &TestApp,
    share: &Value,
    headers: Headers<'_>,
    body: &Value,
) -> Response<Body> {
    let token = text(share, "management_token");
    let mut headers = headers.to_vec();
    headers.push(("x-share-management-token", &token));
    headers.push(("content-type", "application/json"));
    call(
        app,
        Method::PATCH,
        &format!("/api/v1/shares/{}", text(share, "code")),
        &headers,
        body.to_string(),
    )
    .await
}

/// Stores a thumbnail for the file at `position`.
pub(crate) async fn put_thumbnail(
    app: &TestApp,
    code: &str,
    position: usize,
    headers: Headers<'_>,
    body: impl Into<Body>,
) -> Response<Body> {
    call(
        app,
        Method::PUT,
        &format!("/api/v1/shares/{code}/files/{position}/preview"),
        headers,
        body,
    )
    .await
}

/// How many thumbnails the table holds for a share, wherever the share is now.
///
/// Read from the table: a route that answers 404 does not say the bytes went.
pub(crate) async fn thumbnails_held(app: &TestApp, share_id: impl Display) -> i64 {
    let row = app
        .state
        .db
        .query_one_raw(Statement::from_string(
            app.state.db.get_database_backend(),
            format!("SELECT COUNT(*) AS n FROM file_previews WHERE share_id = '{share_id}'"),
        ))
        .await
        .expect("query")
        .expect("a count");
    row.try_get("", "n").expect("a number")
}

/// Every address a share can be read at without managing it, with the method.
///
/// A route added later belongs in this list.
pub(crate) fn public_routes(code: &str) -> Vec<(Method, String)> {
    let mut routes = vec![
        (Method::GET, format!("/api/v1/shares/{code}")),
        (Method::POST, format!("/api/v1/shares/{code}/unlock")),
    ];
    for path in [
        "raw",
        "download",
        "download?file=0",
        "download?format=zip",
        "preview?file=0",
        "segments",
        "segments/0",
        "og.png",
    ] {
        routes.push((Method::GET, format!("/s/{code}/{path}")));
    }
    routes.push((Method::HEAD, format!("/s/{code}/download")));
    routes
}

/// Asserts that whoever sends these headers cannot tell a deposit from a code
/// nobody has, on any public route.
pub(crate) async fn finds_nothing(app: &TestApp, code: &str, who: &str, headers: Headers<'_>) {
    // Each of these counts as a wrong guess, which is right and would soon have
    // every answer read 429.
    app.state
        .throttles
        .lookup
        .reset(tessera_server::auth::proxy::UNPLACEABLE);
    for ((method, uri), (_, nowhere)) in public_routes(code).into_iter().zip(public_routes(NOBODYS))
    {
        let response = call(app, method.clone(), &uri, headers, Body::empty()).await;
        assert_eq!(
            response.status(),
            StatusCode::NOT_FOUND,
            "{who}: {method} {uri}"
        );
        let said = body_string(response).await;
        let missing =
            body_string(call(app, method.clone(), &nowhere, headers, Body::empty()).await).await;
        assert_eq!(said, missing, "{who}: {method} {uri} gives itself away");
    }
}

/// Asserts that whoever sends these headers can read a photo and its thumbnail.
async fn opens(app: &TestApp, code: &str, headers: Headers<'_>) {
    for uri in [
        format!("/api/v1/shares/{code}"),
        format!("/s/{code}/preview?file=0"),
        format!("/s/{code}/download"),
    ] {
        expect_status(
            call(app, Method::GET, &uri, headers, Body::empty()).await,
            StatusCode::OK,
        )
        .await;
    }
}

// ── scenarios for every dialect ─────────────────────────────────────

/// A deposit is its owner's alone, outlives its request as such, and becomes an
/// ordinary share when its owner says so.
///
/// `suffix` keeps account names unique in a database that outlives the run.
pub(crate) async fn a_deposit_is_private_until_published(app: &TestApp, suffix: &str) {
    let owner = register(app, &format!("asks{suffix}")).await;
    let other = register(app, &format!("other{suffix}")).await;
    let request = ask(app, &owner, &json!({ "title": "Lake photos" })).await;
    let Deposit { code, token } = deposit(app, &request).await;
    let sender = [("x-share-management-token", token.as_str())];
    expect_status(
        put_thumbnail(app, &code, 0, &sender, WEBP).await,
        StatusCode::NO_CONTENT,
    )
    .await;

    let strangers: [(&str, Headers<'_>); 4] = [
        ("a stranger", &[]),
        ("another account", &[("cookie", &other)]),
        ("the sender", &sender),
        (
            "the sender, signed in",
            &[
                ("cookie", &other),
                ("x-share-management-token", token.as_str()),
            ],
        ),
    ];
    for (who, headers) in strangers {
        finds_nothing(app, &code, who, headers).await;
    }

    let mine = [("cookie", owner.as_str())];
    opens(app, &code, &mine).await;

    // The request goes, and with it the only other row saying this was one.
    expect_status(
        call(
            app,
            Method::DELETE,
            &format!("/api/v1/requests/{request}"),
            &mine,
            Body::empty(),
        )
        .await,
        StatusCode::NO_CONTENT,
    )
    .await;
    for (who, headers) in strangers {
        finds_nothing(app, &code, who, headers).await;
    }

    let published = answer_json(
        app,
        Method::PATCH,
        &format!("/api/v1/shares/{code}"),
        &mine,
        &json!({ "publish": true }),
        StatusCode::OK,
    )
    .await;
    assert_eq!(published.get("private"), Some(&json!(false)));
    assert_eq!(published.get("request"), Some(&Value::Null));
    opens(app, &code, &[]).await;

    // Handed out to send files with, not to keep a hold on what is now a public
    // page.
    expect_status(
        put_thumbnail(app, &code, 0, &sender, WEBP).await,
        StatusCode::NOT_FOUND,
    )
    .await;
    expect_status(
        call(
            app,
            Method::DELETE,
            &format!("/api/v1/shares/{code}"),
            &sender,
            Body::empty(),
        )
        .await,
        StatusCode::NOT_FOUND,
    )
    .await;
}

/// Of many senders after the last place, one gets it.
pub(crate) async fn the_last_place_goes_to_one_sender(app: &TestApp, suffix: &str) {
    let owner = register(app, &format!("last{suffix}")).await;
    let request = ask(
        app,
        &owner,
        &json!({ "title": "Two of you", "max_deposits": 2 }),
    )
    .await;
    deposit(app, &request).await;

    let answers = join_all((0..12).map(|_| send_file(app, &request, JPEG))).await;
    let mut kept = 0;
    for response in answers {
        if response.status() == StatusCode::CREATED {
            kept += 1;
        } else {
            refused(response, StatusCode::GONE, "request_full").await;
        }
    }
    assert_eq!(kept, 1, "one place was left");
    assert_eq!(places_taken(app, &owner, &request).await, 2);
}

/// Two shares cannot answer to one name, however close together they ask, and a
/// share nobody can open any more gives its name up.
pub(crate) async fn an_alias_has_one_holder(app: &TestApp, suffix: &str) {
    let locked: Headers<'_> = &[("x-share-password", "4271")];
    let alias = format!("trip-{}", suffix.to_ascii_lowercase());
    let wanted = json!({ "alias": alias });
    let first = upload(app, "?filename=a.txt&max_uses=1", locked, "one").await;
    let second = upload(app, "?filename=b.txt&max_uses=1", locked, "two").await;

    let (one, two) = tokio::join!(
        change(app, &first, &[], &wanted),
        change(app, &second, &[], &wanted)
    );
    let (holder, loser, told) = if one.status() == StatusCode::OK {
        (first, second, two)
    } else {
        expect_status(two, StatusCode::OK).await;
        (second, first, one)
    };
    refused(told, StatusCode::CONFLICT, "alias_taken").await;

    // By the name, which finds the winner and spends its only retrieval.
    let found = answer(
        app,
        Method::GET,
        &format!("/api/v1/shares/{alias}"),
        locked,
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(text(&found, "code"), text(&holder, "code"));
    answer(
        app,
        Method::POST,
        &format!("/api/v1/shares/{alias}/unlock"),
        locked,
        Body::empty(),
        StatusCode::OK,
    )
    .await;

    let now =
        body_json(expect_status(change(app, &loser, &[], &wanted).await, StatusCode::OK).await)
            .await;
    assert_eq!(text(&now, "path"), format!("/s/{alias}"));
    let found = answer(
        app,
        Method::GET,
        &format!("/api/v1/shares/{alias}"),
        locked,
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(text(&found, "code"), text(&loser, "code"));

    // Different names are no contest, even next to each other in the index.
    let asks = ["a", "b", "c", "d"].map(|end| {
        let alias = format!("{alias}-{end}");
        async move {
            let share = upload(app, "?filename=c.txt", locked, "three").await;
            (share, json!({ "alias": alias }))
        }
    });
    let asks = join_all(asks).await;
    for response in join_all(
        asks.iter()
            .map(|(share, alias)| change(app, share, &[], alias)),
    )
    .await
    {
        expect_status(response, StatusCode::OK).await;
    }
}

/// A page sends the thumbnails of an album side by side, and may send them
/// again.
pub(crate) async fn an_album_gets_its_thumbnails_at_once(app: &TestApp) {
    let share = upload(app, "?filename=0.jpg", &[], JPEG).await;
    let (id, code) = (text(&share, "id"), text(&share, "code"));
    let token = text(&share, "management_token");
    let proof = [("x-share-management-token", token.as_str())];
    for position in 1..6 {
        answer(
            app,
            Method::POST,
            &format!("/api/v1/shares/{code}/files?filename={position}.jpg"),
            &proof,
            JPEG,
            StatusCode::CREATED,
        )
        .await;
    }
    for picture in [WEBP, JPEG] {
        let sent = (0..6).map(|position| put_thumbnail(app, &code, position, &proof, picture));
        for response in join_all(sent).await {
            expect_status(response, StatusCode::NO_CONTENT).await;
        }
        assert_eq!(thumbnails_held(app, &id).await, 6);
    }
}

/// A thumbnail is replaced by the next one, and leaves with what it shows.
pub(crate) async fn thumbnails_leave_with_the_content(app: &TestApp) {
    for removed_by_the_sweep in [true, false] {
        let share = upload(app, "?filename=lake.jpg", &[], JPEG).await;
        let (id, code) = (text(&share, "id"), text(&share, "code"));
        let token = text(&share, "management_token");
        let proof = [("x-share-management-token", token.as_str())];

        for picture in [WEBP, JPEG] {
            expect_status(
                put_thumbnail(app, &code, 0, &proof, picture).await,
                StatusCode::NO_CONTENT,
            )
            .await;
        }
        assert_eq!(thumbnails_held(app, &id).await, 1, "one per file");
        let shown = expect_status(
            app.get(&format!("/s/{code}/preview?file=0")).await,
            StatusCode::OK,
        )
        .await;
        assert_eq!(
            shown.headers().get(header::CONTENT_TYPE).expect("a type"),
            "image/jpeg",
            "the second one replaced the first"
        );

        if removed_by_the_sweep {
            // What the sweep does to a share that ended, whose row stays.
            let id = tessera_core::ShareId::parse(&id).expect("an id");
            app.state
                .shares
                .mark_content_removed(id)
                .await
                .expect("remove the content");
        } else {
            expect_status(
                call(
                    app,
                    Method::DELETE,
                    &format!("/api/v1/shares/{code}"),
                    &proof,
                    Body::empty(),
                )
                .await,
                StatusCode::NO_CONTENT,
            )
            .await;
        }
        assert_eq!(
            thumbnails_held(app, &id).await,
            0,
            "swept: {removed_by_the_sweep}"
        );
    }
}
