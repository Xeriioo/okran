//! Readable links: a name anybody can guess, so only in front of a password.

use axum::{
    body::Body,
    http::{Method, StatusCode},
};
use okran_server::auth::throttle::MAX_ATTEMPTS;
use serde_json::{Value, json};

use crate::{
    common,
    common::{
        TestApp, body_json, expect_status,
        sharing::{self, Headers, answer, call, change, refused, text, upload},
    },
};

const LOCKED: Headers<'static> = &[("x-share-password", "4271")];

#[tokio::test]
async fn an_alias_has_one_holder() {
    sharing::an_alias_has_one_holder(&TestApp::ready().await, "sq").await;
}

#[tokio::test]
async fn an_alias_needs_a_password() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=a.txt", &[], "one").await;
    let named = json!({ "alias": "vacances" });

    refused(
        change(&app, &share, &[], &named).await,
        StatusCode::BAD_REQUEST,
        "alias_needs_password",
    )
    .await;
    expect_status(app.get("/s/vacances/download").await, StatusCode::NOT_FOUND).await;

    // One set in the same request counts.
    let now =
        body_json(expect_status(change(&app, &share, LOCKED, &named).await, StatusCode::OK).await)
            .await;
    assert_eq!(text(&now, "path"), "/s/vacances");
}

#[tokio::test]
async fn the_password_stays_while_the_alias_does() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=a.txt", LOCKED, "one").await;
    expect_status(
        change(&app, &share, &[], &json!({ "alias": "vacances" })).await,
        StatusCode::OK,
    )
    .await;

    for unlocking in [
        json!({ "remove_password": true }),
        json!({ "remove_password": true, "alias": "holidays" }),
    ] {
        refused(
            change(&app, &share, &[], &unlocking).await,
            StatusCode::BAD_REQUEST,
            "alias_needs_password",
        )
        .await;
    }
    // Refused whole: still locked, still under the first name.
    refused(
        app.get("/s/vacances/download").await,
        StatusCode::UNAUTHORIZED,
        "share_password_required",
    )
    .await;
    expect_status(app.get("/s/holidays/download").await, StatusCode::NOT_FOUND).await;

    let both = json!({ "remove_password": true, "alias": null });
    let now =
        body_json(expect_status(change(&app, &share, &[], &both).await, StatusCode::OK).await)
            .await;
    assert_eq!(now["alias"], Value::Null);
    assert_eq!(now["has_password"], false);
    assert_eq!(text(&now, "path"), format!("/s/{}", text(&share, "code")));
}

/// The code is tried first, so an alias that reads as one would send whoever
/// was given it to somebody else's share.
#[tokio::test]
async fn another_shares_code_is_not_a_name_to_take() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=a.txt", LOCKED, "one").await;
    let other = upload(&app, "?filename=b.txt", &[], "two").await;
    let alias = text(&other, "code").to_ascii_lowercase();
    refused(
        change(&app, &share, &[], &json!({ "alias": alias })).await,
        StatusCode::CONFLICT,
        "alias_taken",
    )
    .await;
}

/// Two names for one password. A counter each would double the guesses at it.
#[tokio::test]
async fn guesses_through_the_alias_and_the_code_share_one_counter() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=a.txt", LOCKED, "one").await;
    expect_status(
        change(&app, &share, &[], &json!({ "alias": "vacances" })).await,
        StatusCode::OK,
    )
    .await;
    let code = text(&share, "code");
    let names = ["vacances", code.as_str(), "VACANCES"];
    let unlock = async |name: &str, password: &str| {
        call(
            &app,
            Method::POST,
            &format!("/api/v1/shares/{name}/unlock"),
            &[("x-share-password", password)],
            Body::empty(),
        )
        .await
    };

    let mut allowed = 0;
    for name in names.iter().cycle().take(3 * 20) {
        let response = unlock(name, "0000").await;
        if response.status() == StatusCode::TOO_MANY_REQUESTS {
            break;
        }
        expect_status(response, StatusCode::UNAUTHORIZED).await;
        allowed += 1;
    }
    assert_eq!(allowed, MAX_ATTEMPTS, "as many as one name allows");

    // Neither name is a way round the block, with the right password or not.
    for name in names {
        expect_status(unlock(name, "4271").await, StatusCode::TOO_MANY_REQUESTS).await;
    }
}

/// Every way to read a share takes the name, and what it answers still names
/// the share by its code.
#[tokio::test]
async fn an_alias_leads_everywhere_the_code_does() {
    let app = TestApp::ready().await;
    let share = upload(&app, "?filename=a.txt", LOCKED, "one").await;
    expect_status(
        change(&app, &share, &[], &json!({ "alias": "Vacances-2026" })).await,
        StatusCode::OK,
    )
    .await;
    let described = answer(
        &app,
        Method::GET,
        "/api/v1/shares/vacances-2026",
        LOCKED,
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(described["code"], share["code"]);
    let issued = answer(
        &app,
        Method::POST,
        "/api/v1/shares/vacances-2026/unlock",
        LOCKED,
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    let ticket = text(&issued, "ticket");
    let sent = expect_status(
        app.get(&format!("/s/vacances-2026/download?t={ticket}"))
            .await,
        StatusCode::OK,
    )
    .await;
    assert_eq!(common::body_string(sent).await, "one");
}
