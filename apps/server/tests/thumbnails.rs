//! Thumbnails: stored as sent, shown to whoever may open the share, gone with
//! what they show.
//!
//! The helpers below sit outside a `#[test]` body, where `clippy.toml`'s test
//! exemptions do not reach.
#![expect(clippy::expect_used, reason = "test fixtures; see module docs")]

mod common;

use axum::{
    body::Body,
    http::{Method, StatusCode, header},
};
use common::{
    TestApp, expect_status,
    sharing::{
        self, JPEG, WEBP, answer, answer_json, call, put_thumbnail, refused, register, text,
        thumbnails_held, upload,
    },
};
use serde_json::{Value, json};
use tessera_core::ShareId;
use tessera_server::db::repository::share::Share;
use time::OffsetDateTime;

/// The most one thumbnail may be.
const CEILING: usize = 128 * 1024;

#[tokio::test]
async fn thumbnails_leave_with_the_content() {
    sharing::thumbnails_leave_with_the_content(&TestApp::ready().await).await;
}

#[tokio::test]
async fn an_album_gets_its_thumbnails_at_once() {
    sharing::an_album_gets_its_thumbnails_at_once(&TestApp::ready().await).await;
}

/// Uploads a photo with a thumbnail.
async fn pictured(app: &TestApp, query: &str, headers: sharing::Headers<'_>) -> Value {
    let share = upload(app, &format!("?filename=lake.jpg{query}"), headers, JPEG).await;
    expect_status(
        store(app, &share, WEBP.to_vec()).await,
        StatusCode::NO_CONTENT,
    )
    .await;
    share
}

async fn store(app: &TestApp, share: &Value, picture: Vec<u8>) -> axum::response::Response {
    let token = text(share, "management_token");
    put_thumbnail(
        app,
        &text(share, "code"),
        0,
        &[("x-share-management-token", &token)],
        picture,
    )
    .await
}

/// The share as the database has it, counters included.
async fn stored(app: &TestApp, share: &Value) -> Share {
    app.state
        .shares
        .find_by_id(ShareId::parse(&text(share, "id")).expect("an id"))
        .await
        .expect("query")
        .expect("the share")
}

/// Past the last of a share's tickets, which the sweep waits for.
fn much_later() -> OffsetDateTime {
    OffsetDateTime::now_utc() + time::Duration::hours(30)
}

/// Through the sweep itself: a share that ran out, and an account that left.
#[tokio::test]
async fn the_sweep_takes_the_thumbnails_of_what_ended() {
    let app = TestApp::ready().await;
    let once = pictured(&app, "&max_uses=1", &[]).await;
    let lasting = pictured(&app, "", &[]).await;
    expect_status(
        app.get(&format!("/s/{}/download", text(&once, "code")))
            .await,
        StatusCode::OK,
    )
    .await;

    // The first account administers the instance and may not leave.
    register(&app, "first").await;
    let leaver = register(&app, "leaver").await;
    let theirs = upload(&app, "?filename=lake.jpg", &[("cookie", &leaver)], JPEG).await;
    expect_status(
        put_thumbnail(
            &app,
            &text(&theirs, "code"),
            0,
            &[("cookie", &leaver)],
            WEBP,
        )
        .await,
        StatusCode::NO_CONTENT,
    )
    .await;
    expect_status(
        call(
            &app,
            Method::DELETE,
            "/api/v1/account",
            &[("cookie", &leaver), ("content-type", "application/json")],
            json!({
                "current_password": "a perfectly adequate passphrase",
                "delete_shares": true,
            })
            .to_string(),
        )
        .await,
        StatusCode::NO_CONTENT,
    )
    .await;

    tessera_server::maintenance::sweep_once(&app.state, much_later()).await;
    assert_eq!(thumbnails_held(&app, text(&once, "id")).await, 0, "used up");
    assert_eq!(thumbnails_held(&app, text(&theirs, "id")).await, 0, "left");
    assert_eq!(
        thumbnails_held(&app, text(&lasting, "id")).await,
        1,
        "still up"
    );
}

/// A page showing twelve photos asks for twelve of these before anyone has
/// decided to download one.
#[tokio::test]
async fn looking_at_a_thumbnail_costs_nothing() {
    let app = TestApp::ready().await;
    let open = pictured(&app, "", &[]).await;
    let once = pictured(&app, "&max_uses=1", &[]).await;
    let code = text(&once, "code");
    let issued = answer(
        &app,
        Method::POST,
        &format!("/api/v1/shares/{code}/unlock"),
        &[],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    let ticket = text(&issued, "ticket");
    let paid = stored(&app, &once).await.use_count;
    assert_eq!(paid, 1, "the ticket is what cost it");

    for _ in 0..4 {
        for uri in [
            format!("/s/{}/preview?file=0", text(&open, "code")),
            format!("/s/{code}/preview?file=0&t={ticket}"),
        ] {
            expect_status(app.get(&uri).await, StatusCode::OK).await;
        }
    }
    for (share, spent) in [(&open, 0), (&once, paid)] {
        let now = stored(&app, share).await;
        assert_eq!(now.use_count, spent);
        assert_eq!((now.view_count, now.copy_count), (0, 0));
    }
}

/// A locked share's pictures are behind its lock, and a counted one's are part
/// of what is counted. The password is not enough: it is `unlock` that counts.
#[tokio::test]
async fn a_locked_or_counted_share_shows_thumbnails_to_ticket_holders_only() {
    let app = TestApp::ready().await;
    let password = [("x-share-password", "4271")];
    let locked = pictured(&app, "", &password).await;
    let counted = pictured(&app, "&max_uses=5", &[]).await;

    let mut tickets = Vec::new();
    for share in [&locked, &counted] {
        let code = text(share, "code");
        let uri = format!("/s/{code}/preview?file=0");
        for headers in [&[][..], &password] {
            expect_status(
                call(&app, Method::GET, &uri, headers, Body::empty()).await,
                StatusCode::NOT_FOUND,
            )
            .await;
        }
        let issued = answer(
            &app,
            Method::POST,
            &format!("/api/v1/shares/{code}/unlock"),
            &password,
            Body::empty(),
            StatusCode::OK,
        )
        .await;
        let ticket = text(&issued, "ticket");
        expect_status(app.get(&format!("{uri}&t={ticket}")).await, StatusCode::OK).await;
        expect_status(
            call(
                &app,
                Method::GET,
                &uri,
                &[("x-share-ticket", &ticket)],
                Body::empty(),
            )
            .await,
            StatusCode::OK,
        )
        .await;
        tickets.push((uri, ticket));
    }
    // Each opens its own share.
    for (uri, ticket) in [
        (&tickets[0].0, &tickets[1].1),
        (&tickets[1].0, &tickets[0].1),
    ] {
        expect_status(
            app.get(&format!("{uri}&t={ticket}")).await,
            StatusCode::NOT_FOUND,
        )
        .await;
    }
}

/// Served inline from the origin that holds everybody's session, so the type is
/// what the bytes say and never what the sender does.
#[tokio::test]
async fn only_a_small_webp_or_jpeg_is_stored() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=lake.jpg", &[], JPEG).await;
    let code = text(&share, "code");
    let token = text(&share, "management_token");
    let claiming = [
        ("x-share-management-token", token.as_str()),
        ("content-type", "image/webp"),
    ];

    for picture in [
        &b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"[..],
        b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>",
        b"RIFF\x04\0\0\0WAVEfmt ",
        b"\xFF\xD8",
    ] {
        expect_status(
            put_thumbnail(&app, &code, 0, &claiming, picture).await,
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
        )
        .await;
    }
    let padded = |length: usize| {
        let mut picture = JPEG.to_vec();
        picture.resize(length, 0);
        picture
    };
    expect_status(
        store(&app, &share, padded(CEILING + 1)).await,
        StatusCode::PAYLOAD_TOO_LARGE,
    )
    .await;
    assert_eq!(thumbnails_held(&app, text(&share, "id")).await, 0);

    // The largest allowed, under the wrong name.
    expect_status(
        put_thumbnail(&app, &code, 0, &claiming, padded(CEILING)).await,
        StatusCode::NO_CONTENT,
    )
    .await;
    let shown = expect_status(
        app.get(&format!("/s/{code}/preview?file=0")).await,
        StatusCode::OK,
    )
    .await;
    let headers = shown.headers();
    assert_eq!(headers[header::CONTENT_TYPE], "image/jpeg");
    assert_eq!(headers[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
    assert!(
        headers[header::CACHE_CONTROL]
            .to_str()
            .is_ok_and(|value| value.contains("private")),
        "no proxy keeps one"
    );
}

#[tokio::test]
async fn a_thumbnail_needs_a_plain_file_and_proof_of_whose_it_is() {
    let app = TestApp::with_config(|config| config.features.encryption = true).await;
    let note = upload(&app, "", &[], "hello").await;
    refused(
        store(&app, &note, WEBP.to_vec()).await,
        StatusCode::CONFLICT,
        "share_is_text",
    )
    .await;
    let sealed = upload(&app, "?encryption=link&sealed_name=bmFtZQ", &[], "sealed").await;
    refused(
        store(&app, &sealed, WEBP.to_vec()).await,
        StatusCode::BAD_REQUEST,
        "share_encrypted",
    )
    .await;

    let share = upload(&app, "?filename=lake.jpg", &[], JPEG).await;
    let code = text(&share, "code");
    let other = register(&app, "other").await;
    for headers in [
        &[][..],
        &[("cookie", other.as_str())],
        &[("x-share-management-token", "not-the-token")],
    ] {
        expect_status(
            put_thumbnail(&app, &code, 0, headers, WEBP).await,
            StatusCode::NOT_FOUND,
        )
        .await;
    }
    let token = text(&share, "management_token");
    expect_status(
        put_thumbnail(
            &app,
            &code,
            1,
            &[("x-share-management-token", &token)],
            WEBP,
        )
        .await,
        StatusCode::NOT_FOUND,
    )
    .await;
}

/// A type switched off, or a share taken down, takes the picture with it.
#[tokio::test]
async fn a_thumbnail_is_held_back_with_its_file() {
    let app = TestApp::ready().await;
    let share = pictured(&app, "", &[]).await;
    let uri = format!("/s/{}/preview?file=0", text(&share, "code"));
    expect_status(app.get(&uri).await, StatusCode::OK).await;

    let mut config = tessera_server::Config::clone(&app.state.config());
    config.share.blocked_extensions = vec!["jpg".to_owned()];
    app.state.replace_config(std::sync::Arc::new(config));
    refused(
        app.get(&uri).await,
        StatusCode::FORBIDDEN,
        "file_type_blocked",
    )
    .await;
}

/// Said in the listing a page is built from, so it asks for none that are not
/// there.
#[tokio::test]
async fn a_share_says_which_of_its_files_have_one() {
    let app = TestApp::ready().await;
    let share = pictured(&app, "", &[]).await;
    let code = text(&share, "code");
    let token = text(&share, "management_token");
    answer(
        &app,
        Method::POST,
        &format!("/api/v1/shares/{code}/files?filename=notes.txt"),
        &[("x-share-management-token", &token)],
        "hello",
        StatusCode::CREATED,
    )
    .await;
    let described = answer_json(
        &app,
        Method::GET,
        &format!("/api/v1/shares/{code}"),
        &[],
        &json!({}),
        StatusCode::OK,
    )
    .await;
    assert_eq!(described["files"][0]["has_preview"], true);
    assert_eq!(described["files"][1]["has_preview"], false);
    expect_status(
        app.get(&format!("/s/{code}/preview?file=1")).await,
        StatusCode::NOT_FOUND,
    )
    .await;
}
