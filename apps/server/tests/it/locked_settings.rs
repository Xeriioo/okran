//! `server.locked_settings`: what the person running the server fixes, and an
//! administrator then cannot change from the panel.

// `clippy.toml`'s test exemptions only reach code inside a `#[test]` body, and
// some of what is below are helpers.
#![expect(
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::panic,
    reason = "test fixture; a panic is how it reports"
)]

use axum::{
    body::Body,
    http::{Method, Response, StatusCode},
};
use rstest::rstest;
use serde_json::{Value, json};
use time::OffsetDateTime;

use crate::{
    common,
    common::{Auth, TestApp, body_json, expect_status},
};

const PASSWORD: &str = "correct horse battery staple";

const SETTINGS: &str = "/api/v1/admin/settings";
const BACKENDS: &str = "/api/v1/admin/storage/backends";

async fn locked(entries: &[&str]) -> (TestApp, String) {
    let entries = entries.iter().map(|entry| (*entry).to_owned()).collect();
    let app = TestApp::with_config(|config| config.server.locked_settings = entries).await;
    let response = expect_status(
        app.json(
            Method::POST,
            "/api/v1/auth/register",
            Auth::None,
            &json!({
                "username": "first",
                "email": "first@example.com",
                "password": PASSWORD,
            }),
        )
        .await,
        StatusCode::CREATED,
    )
    .await;
    let admin = common::session_cookie(&response);
    (app, admin)
}

/// The whole body of a `403`, having checked that its code is the one expected.
async fn refused(response: Response<Body>, code: &str) -> Value {
    let body = body_json(expect_status(response, StatusCode::FORBIDDEN).await).await;
    assert_eq!(body["code"], code, "{body}");
    body
}

async fn listing(app: &TestApp, admin: &str) -> Value {
    body_json(
        expect_status(
            app.empty(Method::GET, SETTINGS, Auth::Cookie(admin)).await,
            StatusCode::OK,
        )
        .await,
    )
    .await
}

fn setting<'a>(body: &'a Value, key: &str) -> &'a Value {
    body["settings"]
        .as_array()
        .expect("a list")
        .iter()
        .find(|entry| entry["key"] == key)
        .unwrap_or_else(|| panic!("{key} should be listed"))
}

#[tokio::test]
async fn a_locked_setting_is_listed_read_only() {
    let (app, admin) = locked(&["mail", "share.blocked_extensions"]).await;
    let body = listing(&app, &admin).await;

    for key in ["mail.host", "mail.password", "share.blocked_extensions"] {
        let entry = setting(&body, key);
        assert_eq!(entry["editable"], false, "{key}");
        assert_eq!(entry["refusal"], "locked", "{key}");
    }
    assert_eq!(setting(&body, "share.code_length")["editable"], true);
    assert_eq!(body["backends_locked"], false);

    // The list is not the panel's to change, locked or not.
    let list = setting(&body, "server.locked_settings");
    assert_eq!(list["refusal"], "fixed_at_boot");
}

#[tokio::test]
async fn neither_saving_nor_previewing_changes_a_locked_setting() {
    let (app, admin) = locked(&["mail"]).await;

    // One locked key refuses the whole batch, clearing included.
    for changes in [
        json!({ "mail.host": "smtp.elsewhere.example.com", "share.code_length": 12 }),
        json!({ "mail.host": null }),
    ] {
        for (method, path) in [
            (Method::PUT, SETTINGS),
            (Method::POST, "/api/v1/admin/settings/preview"),
        ] {
            let response = app
                .json(
                    method,
                    path,
                    Auth::Cookie(&admin),
                    &json!({ "changes": changes, "confirm": true }),
                )
                .await;
            let body = refused(response, "setting_locked").await;
            assert_eq!(body["details"]["key"], "mail.host", "{body}");
        }
    }

    let body = listing(&app, &admin).await;
    assert_eq!(setting(&body, "share.code_length")["source"], "default");
    assert!(app.state.settings.all().await.expect("stored").is_empty());
}

#[tokio::test]
async fn the_list_cannot_be_emptied_from_the_panel() {
    let (app, admin) = locked(&["mail"]).await;
    let response = app
        .json(
            Method::PUT,
            SETTINGS,
            Auth::Cookie(&admin),
            &json!({ "changes": { "server.locked_settings": [] } }),
        )
        .await;
    let body = body_json(expect_status(response, StatusCode::BAD_REQUEST).await).await;
    assert_eq!(body["code"], "setting_fixed_at_boot", "{body}");
}

/// A row written before the key was locked, or by hand, has no say any more,
/// and saving something else does not bring it back.
#[tokio::test]
async fn a_stored_value_is_ignored_once_its_key_is_locked() {
    let (app, admin) = locked(&["share.code_length"]).await;
    app.state
        .settings
        .set("share.code_length", &json!(12), OffsetDateTime::now_utc())
        .await
        .expect("a row");

    let body = listing(&app, &admin).await;
    let entry = setting(&body, "share.code_length");
    assert_eq!(entry["value"], 8);
    assert_eq!(entry["source"], "default");

    expect_status(
        app.json(
            Method::PUT,
            SETTINGS,
            Auth::Cookie(&admin),
            &json!({ "changes": { "share.ticket_ttl_hours": 3 } }),
        )
        .await,
        StatusCode::OK,
    )
    .await;
    assert_eq!(app.state.config().share.code_length, 8);
    assert_eq!(app.state.config().share.ticket_ttl_hours, 3);
    assert_eq!(
        app.state.config().server.locked_settings,
        ["share.code_length"],
        "a save must not drop the lock"
    );
}

#[rstest]
#[case::the_section("storage")]
#[case::the_backends("storage.backends")]
#[tokio::test]
async fn every_write_to_the_backends_is_refused(#[case] entry: &str) {
    let (app, admin) = locked(&[entry]).await;
    let list = async || {
        body_json(
            expect_status(
                app.empty(Method::GET, BACKENDS, Auth::Cookie(&admin)).await,
                StatusCode::OK,
            )
            .await,
        )
        .await
    };
    let before = list().await;
    let seeded = before[0]["name"].as_str().expect("the seeded backend");
    let one = format!("{BACKENDS}/{seeded}");

    for (method, path, body) in [
        (
            Method::POST,
            BACKENDS.to_owned(),
            json!({ "name": "cold", "url": "memory://" }),
        ),
        (Method::PUT, one.clone(), json!({ "url": "memory://" })),
        (Method::PATCH, one.clone(), json!({ "direct_access": true })),
        (
            Method::DELETE,
            one.clone(),
            json!({ "current_password": PASSWORD }),
        ),
        (Method::PUT, format!("{one}/default"), json!({})),
    ] {
        let response = app.json(method, &path, Auth::Cookie(&admin), &body).await;
        refused(response, "backends_locked").await;
    }

    let after = list().await;
    assert_eq!(after.as_array().expect("a list").len(), 1, "{after}");
    for field in ["name", "url", "is_default", "direct_access"] {
        assert_eq!(after[0][field], before[0][field], "{field}");
    }
    assert_eq!(listing(&app, &admin).await["backends_locked"], true);
}

/// The probe fetches whatever address it is handed. With the issuer locked
/// there is nothing to try out, so nothing is connected to.
#[rstest]
#[case::the_section("auth.oidc")]
#[case::the_issuer("auth.oidc.issuer")]
#[case::the_secret_sent_to_it("auth.oidc.client_secret")]
#[tokio::test]
async fn the_discovery_probe_connects_nowhere(#[case] entry: &str) {
    let (app, admin) = locked(&[entry]).await;
    let listener = std::net::TcpListener::bind("127.0.0.1:0").expect("a port");
    listener.set_nonblocking(true).expect("nonblocking");
    let url = format!("http://{}", listener.local_addr().expect("an address"));

    let response = app
        .json(
            Method::POST,
            "/api/v1/admin/settings/oidc/discovery",
            Auth::Cookie(&admin),
            &json!({ "url": url }),
        )
        .await;
    refused(response, "setting_locked").await;
    assert_eq!(
        listener.accept().map(|_| ()).map_err(|error| error.kind()),
        Err(std::io::ErrorKind::WouldBlock),
        "something connected"
    );
}

/// The default: nothing is listed, and nothing behaves differently.
#[tokio::test]
async fn an_empty_list_locks_nothing() {
    let (app, admin) = locked(&[]).await;

    let body = listing(&app, &admin).await;
    assert_eq!(body["backends_locked"], false);
    assert!(
        body["settings"]
            .as_array()
            .expect("a list")
            .iter()
            .all(|entry| entry["refusal"] != "locked"),
        "{body}"
    );

    expect_status(
        app.json(
            Method::PUT,
            SETTINGS,
            Auth::Cookie(&admin),
            &json!({ "changes": { "mail.password": "a-relay-password" } }),
        )
        .await,
        StatusCode::OK,
    )
    .await;
    expect_status(
        app.json(
            Method::POST,
            BACKENDS,
            Auth::Cookie(&admin),
            &json!({ "name": "cold", "url": "memory://" }),
        )
        .await,
        StatusCode::OK,
    )
    .await;
}
