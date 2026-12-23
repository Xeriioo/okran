//! Links mailed to people: who gets one, what it says afterwards, and who is
//! reminded.
//!
//! The helpers below sit outside a `#[test]` body, where `clippy.toml`'s test
//! exemptions do not reach.
#![cfg(feature = "email")]
#![expect(clippy::expect_used, reason = "test fixtures; see module docs")]

mod common;

use std::time::Duration;

use axum::{
    body::Body,
    http::{Method, StatusCode},
};
use common::{
    Auth, TestApp, body_json, expect_status,
    relay::Relay,
    session_cookie,
    sharing::{JPEG, answer, ask, call, deposit, refused, register, text},
};
use sea_orm::ConnectionTrait as _;
use serde_json::{Value, json};
use tessera_server::{config::MailTls, mail::remind_ending};
use time::OffsetDateTime;

async fn mailing() -> (TestApp, Relay) {
    let relay = Relay::start().await;
    let port = relay.port;
    let app = TestApp::with_config(|config| {
        "127.0.0.1".clone_into(&mut config.mail.host);
        config.mail.port = port;
        config.mail.tls = MailTls::None;
        "tessera@example.com".clone_into(&mut config.mail.from);
        "https://tessera.example.com".clone_into(&mut config.mail.public_url);
    })
    .await;
    (app, relay)
}

async fn run(app: &TestApp, sql: &str) {
    app.state
        .db
        .execute_unprepared(sql)
        .await
        .expect("the statement runs");
}

/// Registers an account by following the link in the mail it gets, which is what
/// confirms its address.
async fn confirmed(app: &TestApp, relay: &Relay, username: &str) -> String {
    let asked = app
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
    expect_status(asked, StatusCode::ACCEPTED).await;
    let mails = async {
        loop {
            let mails = relay.take();
            if !mails.is_empty() {
                return mails;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    };
    let mails = tokio::time::timeout(Duration::from_secs(20), mails)
        .await
        .expect("the confirmation arrives");
    let response = app
        .json(
            Method::POST,
            "/api/v1/auth/register/confirm",
            Auth::None,
            &json!({ "token": mails.first().expect("one").token("token") }),
        )
        .await;
    session_cookie(&expect_status(response, StatusCode::CREATED).await)
}

async fn share(app: &TestApp, owner: &str, query: &str) -> String {
    let made = answer(
        app,
        Method::POST,
        &format!("/api/v1/shares?filename=lake.jpg{query}"),
        &[("cookie", owner)],
        JPEG,
        StatusCode::CREATED,
    )
    .await;
    text(&made, "code")
}

async fn mail(app: &TestApp, owner: &str, of: &str, emails: &[&str]) -> axum::response::Response {
    call(
        app,
        Method::POST,
        &format!("/api/v1/{of}/recipients"),
        &[("cookie", owner), ("content-type", "application/json")],
        json!({ "emails": emails }).to_string(),
    )
    .await
}

async fn mailed(app: &TestApp, owner: &str, of: &str, emails: &[&str]) -> Vec<Value> {
    let response = mail(app, owner, of, emails).await;
    assert_eq!(response.status(), StatusCode::OK);
    rows(&body_json(response).await)
}

async fn listed(app: &TestApp, owner: &str, of: &str) -> Vec<Value> {
    let list = answer(
        app,
        Method::GET,
        &format!("/api/v1/{of}/recipients"),
        &[("cookie", owner)],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    rows(&list)
}

fn rows(list: &Value) -> Vec<Value> {
    list["data"].as_array().expect("a list").clone()
}

async fn report(app: &TestApp, token: &str, kind: &str) -> StatusCode {
    call(
        app,
        Method::POST,
        &format!("/api/v1/recipients/{token}/events"),
        &[("content-type", "application/json")],
        json!({ "kind": kind }).to_string(),
    )
    .await
    .status()
}

#[tokio::test]
async fn a_mailed_share_says_who_opened_it() {
    let (app, relay) = mailing().await;
    let owner = confirmed(&app, &relay, "owner").await;
    let of = format!("shares/{}", share(&app, &owner, "&title=Lake").await);

    let list = mailed(
        &app,
        &owner,
        &of,
        &[
            "camille@example.org",
            "noor@example.org",
            "Noor@example.org",
        ],
    )
    .await;
    assert_eq!(list.len(), 2, "one address in two spellings is one person");
    assert!(list.iter().all(|row| row["sent_at"].is_string()));

    let mails = relay.take();
    let to: Vec<_> = mails.iter().map(|mail| mail.to.as_str()).collect();
    assert_eq!(to, ["camille@example.org", "noor@example.org"]);
    assert!(mails[0].text.contains("Reply-To: owner@example.com"));
    assert!(mails[0].text.contains("lake.jpg"));
    assert_ne!(mails[0].token("to"), mails[1].token("to"), "a link each");

    assert_eq!(
        report(&app, &mails[0].token("to"), "opened").await,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        report(&app, &mails[1].token("to"), "done").await,
        StatusCode::NO_CONTENT
    );
    let list = listed(&app, &owner, &of).await;
    assert!(list[0]["opened_at"].is_string());
    assert!(list[0]["done_at"].is_null());
    assert!(
        list[1]["opened_at"].is_string(),
        "done with it is past opening it"
    );
    assert!(list[1]["done_at"].is_string());

    // The same answer as for a token somebody has.
    assert_eq!(
        report(&app, "nobody-has-this", "opened").await,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        report(&app, &mails[0].token("to"), "read").await,
        StatusCode::BAD_REQUEST
    );
}

#[tokio::test]
async fn an_address_the_relay_refuses_is_shown_as_not_reached() {
    let (app, relay) = mailing().await;
    let owner = confirmed(&app, &relay, "owner").await;
    let of = format!("shares/{}", share(&app, &owner, "").await);
    let list = mailed(
        &app,
        &owner,
        &of,
        &["refused@example.org", "noor@example.org"],
    )
    .await;
    assert!(list[0]["sent_at"].is_null());
    assert!(list[1]["sent_at"].is_string());
    assert_eq!(relay.take().len(), 1);
}

#[tokio::test]
async fn mailing_needs_a_confirmed_address_and_the_callers_own_link() {
    let (app, relay) = mailing().await;
    let owner = confirmed(&app, &relay, "owner").await;
    run(&app, "UPDATE users SET email_verified_at = NULL").await;
    let of = format!("shares/{}", share(&app, &owner, "").await);
    let to = ["noor@example.org"];
    refused(
        mail(&app, &owner, &of, &to).await,
        StatusCode::FORBIDDEN,
        "email_not_verified",
    )
    .await;

    let other = confirmed(&app, &relay, "other").await;
    assert_eq!(
        mail(&app, &other, &of, &to).await.status(),
        StatusCode::NOT_FOUND
    );

    // Files received are private, and a key in the link is not the server's to
    // send.
    let request = ask(&app, &other, &json!({ "title": "Lake photos" })).await;
    let received = format!("shares/{}", deposit(&app, &request).await.code);
    assert_eq!(
        mail(&app, &other, &received, &to).await.status(),
        StatusCode::BAD_REQUEST
    );
    assert_eq!(relay.take().len(), 0);
}

#[tokio::test]
async fn mailing_is_off_without_a_relay_or_when_switched_off() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let of = format!("shares/{}", share(&app, &owner, "").await);
    refused(
        mail(&app, &owner, &of, &["noor@example.org"]).await,
        StatusCode::CONFLICT,
        "mail_disabled",
    )
    .await;
    let can = answer(
        &app,
        Method::GET,
        "/api/v1/capabilities",
        &[],
        Body::empty(),
        StatusCode::OK,
    )
    .await;
    assert_eq!(can["invitations"], false);
}

#[tokio::test]
async fn an_account_mails_so_many_addresses_a_day() {
    let (app, relay) = mailing().await;
    let owner = confirmed(&app, &relay, "owner").await;
    let of = format!("shares/{}", share(&app, &owner, "").await);
    let everybody: Vec<_> = (0..20).map(|n| format!("p{n}@example.org")).collect();
    let everybody: Vec<_> = everybody.iter().map(String::as_str).collect();
    for _ in 0..3 {
        mailed(&app, &owner, &of, &everybody).await;
    }
    assert_eq!(
        mail(&app, &owner, &of, &["one@example.org"]).await.status(),
        StatusCode::TOO_MANY_REQUESTS
    );
}

/// Only those still expected, only near the end, and only once.
#[tokio::test]
async fn whoever_has_not_answered_is_reminded_once() {
    let (app, relay) = mailing().await;
    let owner = confirmed(&app, &relay, "owner").await;
    let request = ask(
        &app,
        &owner,
        &json!({ "title": "Papers", "expires_in_hours": 72, "items": ["Passport"] }),
    )
    .await;
    let of = format!("requests/{request}");
    mailed(
        &app,
        &owner,
        &of,
        &["camille@example.org", "noor@example.org"],
    )
    .await;
    let mails = relay.take();
    assert!(mails[0].text.contains("Passport"));
    report(&app, &mails[0].token("to"), "done").await;

    let now = OffsetDateTime::now_utc();
    let reminded = async |at| remind_ending(&app.state, at).await.expect("a pass");
    assert_eq!(reminded(now).await, 0, "three days left");
    let last_day = now + time::Duration::hours(50);
    assert_eq!(reminded(last_day).await, 1);
    assert_eq!(reminded(last_day).await, 0, "once");

    let mails = relay.take();
    assert_eq!(mails.len(), 1);
    assert_eq!(mails[0].to, "noor@example.org");
}
