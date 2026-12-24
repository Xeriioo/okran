//! The server's integration tests, one module per area.
//!
//! One binary and not one per file: each would link the whole server again,
//! which takes longer than compiling the tests. nextest still runs every test in
//! a process of its own.
//!
//! ```text
//! cargo nextest run -p okran-server -E 'test(/^shares::/)'
//! ```

mod admin;
mod aliases;
mod api;
mod archive_formats;
mod audit;
mod auth;
mod backends;
mod bandwidth;
mod blocked_types;
mod common;
mod contract;
mod curl;
mod device;
mod encryption;
mod llms;
mod locked_settings;
mod logs;
mod mfa;
mod oauth;
mod object_store;
mod object_store_multipart;
mod oidc;
mod passkeys;
mod preferences;
mod pwned;
mod recipients;
mod requests;
mod resumable;
mod reviews;
mod scanning;
mod shares;
mod spaces;
mod speed;
mod thumbnails;
mod timeouts;
mod webhooks;
