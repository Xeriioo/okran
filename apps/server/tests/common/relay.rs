//! A mail relay that takes everything and keeps it, for tests that read what was
//! really sent. It speaks just enough SMTP for one message per connection.

use std::sync::{Arc, Mutex};

use tokio::{
    io::{AsyncBufReadExt as _, AsyncWriteExt as _, BufReader},
    net::{TcpListener, TcpStream},
};

/// A message as it arrived.
#[derive(Debug, Clone)]
pub(crate) struct Received {
    /// Who the envelope named.
    pub(crate) to: String,
    /// Headers and body, with quoted-printable undone as far as ASCII goes.
    pub(crate) text: String,
}

impl Received {
    /// The secret in the link this person was sent, whichever parameter has it.
    pub(crate) fn token(&self, parameter: &str) -> String {
        let (_, after) = self
            .text
            .split_once(&format!("?{parameter}="))
            .expect("a link of their own");
        after
            .chars()
            .take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
            .collect()
    }
}

/// The relay, listening until the test ends.
pub(crate) struct Relay {
    pub(crate) port: u16,
    received: Arc<Mutex<Vec<Received>>>,
}

impl Relay {
    /// Takes all but the mail for an address starting with `refused`, as a relay
    /// does with a mailbox it knows is gone.
    pub(crate) async fn start() -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("a port");
        let port = listener.local_addr().expect("its address").port();
        let received = Arc::new(Mutex::new(Vec::new()));
        let kept = Arc::clone(&received);
        tokio::spawn(async move {
            while let Ok((stream, _)) = listener.accept().await {
                tokio::spawn(converse(stream, Arc::clone(&kept)));
            }
        });
        Self { port, received }
    }

    /// What has arrived since the last call, by address.
    pub(crate) fn take(&self) -> Vec<Received> {
        let mut mails = std::mem::take(&mut *self.received.lock().expect("the inbox"));
        mails.sort_by(|a, b| a.to.cmp(&b.to));
        mails
    }
}

async fn converse(stream: TcpStream, kept: Arc<Mutex<Vec<Received>>>) {
    // Whoever hangs up early has sent nothing worth keeping.
    drop(take_mail(stream, &kept).await);
}

async fn take_mail(stream: TcpStream, kept: &Mutex<Vec<Received>>) -> std::io::Result<()> {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();
    let mut to = String::new();
    writer.write_all(b"220 test\r\n").await?;
    while let Some(line) = lines.next_line().await? {
        let answer: &[u8] = match line.get(..4).unwrap_or_default() {
            "RCPT" if line.contains("<refused") => b"550 no such mailbox\r\n",
            "RCPT" => {
                let address = line.split(['<', '>']).nth(1).unwrap_or_default();
                address.clone_into(&mut to);
                b"250 ok\r\n"
            }
            "DATA" => {
                writer.write_all(b"354 go on\r\n").await?;
                let mut text = String::new();
                while let Some(line) = lines.next_line().await? {
                    if line == "." {
                        break;
                    }
                    // A line ending in `=` goes on in the next one.
                    if let Some(partial) = line.strip_suffix('=') {
                        text.push_str(partial);
                    } else {
                        text.push_str(&line);
                        text.push('\n');
                    }
                }
                let text = text.replace("=3D", "=");
                kept.lock().expect("the inbox").push(Received {
                    to: std::mem::take(&mut to),
                    text,
                });
                b"250 kept\r\n"
            }
            "QUIT" => {
                return writer.write_all(b"221 bye\r\n").await;
            }
            _ => b"250 ok\r\n",
        };
        writer.write_all(answer).await?;
    }
    Ok(())
}
