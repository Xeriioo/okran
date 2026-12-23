//! Sending mail, when the instance is set up to.
//!
//! # The whole module is optional twice over
//!
//! Once at compile time (the `email` cargo feature, on by default because it
//! costs 37 KB) and once at run time (an empty `mail.host`, the default). Neither is the usual case
//! for the audience this is built for: one person on a NAS gets back into a forgotten account with
//! `reset-password` on the box, and never configures a relay at all.
//!
//! That is why [`Mailer::from_config`] returns `None` instead of failing, and
//! why every caller treats `None` as "this instance does not do that" and not
//! as an error to report.

mod deposit;
mod invite;
mod letter;
mod review;

pub use deposit::tell_owner;
pub use invite::{Mailed, invite, remind_ending};
pub use letter::{Asked, Letter, Received, Remarked, Shared, Writer};
pub use review::tell_reviewed;

/// Anything that stopped a message being handed to the relay.
#[derive(Debug, thiserror::Error)]
pub enum MailError {
    /// The address, subject or body was not something a message can be built
    /// from.
    #[error("could not build the message: {0}")]
    Build(String),

    /// The relay refused it, or could not be reached.
    #[error("could not send the message: {0}")]
    Send(String),

    /// `mail.tls` is `none` and the relay is not on a private network.
    #[error("refusing to send mail unencrypted to {0}, which is not a private or loopback address")]
    NotPrivate(String),
}

#[cfg(feature = "email")]
mod smtp {
    use std::net::{IpAddr, SocketAddr};

    use lettre::{
        AsyncSmtpTransport, AsyncTransport as _, Message, Tokio1Executor, message::MultiPart,
        transport::smtp::authentication::Credentials,
    };

    use super::{Letter, MailError};
    use crate::config::{MailConfig, MailTls};

    /// A configured relay.
    #[derive(Clone)]
    pub struct Mailer {
        route: Route,
        from: String,
    }

    /// How a message reaches the relay.
    #[derive(Clone)]
    enum Route {
        /// Encrypted, one way or the other. Built once and reused.
        Tls(AsyncSmtpTransport<Tokio1Executor>),
        /// In the clear. Built per message, against the address the host
        /// resolves to at that moment, once that address is known to be
        /// private. See [`private_address`].
        Plain {
            host: String,
            port: u16,
            credentials: Option<Credentials>,
        },
    }

    impl std::fmt::Debug for Mailer {
        fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
            // The transport holds the credentials, so it does not get printed.
            formatter
                .debug_struct("Mailer")
                .field("from", &self.from)
                .finish_non_exhaustive()
        }
    }

    impl Mailer {
        /// Builds a relay from configuration, or `None` when there is none.
        ///
        /// # Errors
        ///
        /// When the host is set but unusable as a relay address.
        pub fn from_config(config: &MailConfig) -> Result<Option<Self>, MailError> {
            if !config.is_configured() {
                return Ok(None);
            }

            let credentials = (!config.username.is_empty())
                .then(|| Credentials::new(config.username.clone(), config.password.clone()));

            // By default, follow the port: 465 is implicit TLS from the first
            // byte, and submission on 587 starts in the clear and upgrades.
            // Getting this backwards gives a handshake error that looks like a
            // certificate problem, which is why it is configurable.
            let builder = match config.tls.on(config.port) {
                MailTls::Implicit => AsyncSmtpTransport::<Tokio1Executor>::relay(&config.host),
                MailTls::None => {
                    return Ok(Some(Self {
                        route: Route::Plain {
                            host: config.host.clone(),
                            port: config.port,
                            credentials,
                        },
                        from: config.from.clone(),
                    }));
                }
                MailTls::Auto | MailTls::Starttls => {
                    AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&config.host)
                }
            }
            .map_err(|error| MailError::Build(error.to_string()))?;

            let mut builder = builder.port(config.port);
            if let Some(credentials) = credentials {
                builder = builder.credentials(credentials);
            }

            Ok(Some(Self {
                route: Route::Tls(builder.build()),
                from: config.from.clone(),
            }))
        }

        /// Hands a message to the relay.
        ///
        /// # Errors
        ///
        /// [`MailError`] when the message cannot be built or the relay refuses.
        pub async fn send(&self, letter: Letter) -> Result<(), MailError> {
            let mut builder = Message::builder();
            if let Some(address) = &letter.reply_to {
                builder = builder.reply_to(
                    address
                        .parse()
                        .map_err(|_| MailError::Build(format!("bad reply address `{address}`")))?,
                );
            }
            let message =
                builder
                    .from(self.from.parse().map_err(|_| {
                        MailError::Build(format!("bad from address `{}`", self.from))
                    })?)
                    .to(letter
                        .to
                        .parse()
                        .map_err(|_| MailError::Build(format!("bad recipient `{}`", letter.to)))?)
                    .subject(letter.subject)
                    .multipart(MultiPart::alternative_plain_html(letter.text, letter.html))
                    .map_err(|error| MailError::Build(error.to_string()))?;

            let sent = match &self.route {
                Route::Tls(transport) => transport.send(message).await,
                Route::Plain {
                    host,
                    port,
                    credentials,
                } => {
                    let address = private_address(host, *port).await?;
                    let mut builder = AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(
                        address.ip().to_string(),
                    )
                    .port(address.port());
                    if let Some(credentials) = credentials {
                        builder = builder.credentials(credentials.clone());
                    }
                    builder.build().send(message).await
                }
            };
            sent.map(|_| ())
                .map_err(|error| MailError::Send(error.to_string()))
        }
    }

    /// Where `host` resolves to, provided every address it resolves to is
    /// private or loopback.
    ///
    /// Resolved here instead of checked once in configuration, because relays
    /// are usually named (`mailpit`, `postfix`) and a name can point elsewhere
    /// tomorrow. The address checked is the address connected to, so it cannot
    /// change in between.
    async fn private_address(host: &str, port: u16) -> Result<SocketAddr, MailError> {
        let addresses: Vec<SocketAddr> = tokio::net::lookup_host((host, port))
            .await
            .map_err(|error| MailError::Send(format!("cannot resolve {host}: {error}")))?
            .collect();
        match addresses.first() {
            Some(first) if addresses.iter().all(|address| is_private(address.ip())) => Ok(*first),
            _ => Err(MailError::NotPrivate(host.to_owned())),
        }
    }

    /// Loopback, RFC 1918, link-local, or an IPv6 unique local address.
    fn is_private(ip: IpAddr) -> bool {
        match ip {
            IpAddr::V4(ip) => ip.is_loopback() || ip.is_private() || ip.is_link_local(),
            IpAddr::V6(ip) => match ip.to_ipv4_mapped() {
                Some(v4) => is_private(IpAddr::V4(v4)),
                None => ip.is_loopback() || ip.is_unique_local() || ip.is_unicast_link_local(),
            },
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn only_this_network_counts_as_private() {
            for ip in [
                "127.0.0.1",
                "10.1.2.3",
                "172.16.0.9",
                "192.168.1.10",
                "169.254.1.1",
                "::1",
                "fd00::1",
                "fe80::1",
                "::ffff:192.168.1.10",
            ] {
                assert!(is_private(ip.parse().expect("an address")), "{ip}");
            }
            for ip in ["8.8.8.8", "172.32.0.1", "2001:db8::1", "::ffff:8.8.8.8"] {
                assert!(!is_private(ip.parse().expect("an address")), "{ip}");
            }
        }

        #[tokio::test]
        #[ignore = "wants Mailpit on 127.0.0.1:11025"]
        async fn plain_mail_reaches_a_local_relay() {
            let config = MailConfig {
                host: "localhost".to_owned(),
                port: 11025,
                tls: MailTls::None,
                from: "tessera@example.com".to_owned(),
                public_url: "http://localhost".to_owned(),
                ..MailConfig::default()
            };
            let mailer = Mailer::from_config(&config)
                .expect("config")
                .expect("a mailer");
            mailer
                .send(Letter {
                    to: "someone@example.com".to_owned(),
                    reply_to: None,
                    subject: "plain".to_owned(),
                    text: "hello".to_owned(),
                    html: "<p>hello</p>".to_owned(),
                })
                .await
                .expect("sent");
        }

        #[tokio::test]
        async fn a_public_relay_is_refused_in_the_clear() {
            assert!(private_address("localhost", 25).await.is_ok());
            assert!(matches!(
                private_address("8.8.8.8", 25).await,
                Err(MailError::NotPrivate(_))
            ));
        }
    }
}

#[cfg(not(feature = "email"))]
mod smtp {
    use super::{Letter, MailError};
    use crate::config::MailConfig;

    /// A relay, on a build with the `email` feature off.
    ///
    /// Constructing one is impossible, so every path that would send is dead
    /// code the optimiser removes. The type exists so the rest of the server
    /// compiles either way instead of being littered with `cfg`.
    #[derive(Debug, Clone)]
    pub struct Mailer(std::convert::Infallible);

    impl Mailer {
        /// Always `None`: this build cannot send mail.
        ///
        /// # Errors
        ///
        /// Never.
        pub const fn from_config(_config: &MailConfig) -> Result<Option<Self>, MailError> {
            Ok(None)
        }

        /// Unreachable: there is no way to hold one of these.
        ///
        /// # Errors
        ///
        /// Never.
        pub async fn send(&self, _letter: Letter) -> Result<(), MailError> {
            match self.0 {}
        }
    }
}

pub use smtp::Mailer;

/// Whether this build can send at all.
///
/// Used at start-up to say something when the configuration asks for mail the
/// binary cannot deliver, a combination that is otherwise silent.
#[must_use]
pub const fn compiled_in() -> bool {
    cfg!(feature = "email")
}
