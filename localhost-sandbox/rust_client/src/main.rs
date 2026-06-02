// main.rs
// Rust CLI Sandbox Client
// Bridges Node.js WebSocket broadcasts to REAPER via a shared file queue

use std::fs::OpenOptions;
use std::io::Write;
use std::thread;
use std::time::Duration;
use serde::{Deserialize, Serialize};
use tungstenite::{connect, Message};
use url::Url;

// Define payload structures matching server.js broadcasts
#[derive(Serialize, Deserialize, Debug)]
struct RegisterPayload {
    #[serde(rename = "type")]
    msg_type: String,
    client: String,
}

#[derive(Deserialize, Debug)]
struct AddMarkerPayload {
    #[serde(rename = "type")]
    msg_type: String,
    seconds: f64,
    comment: String,
}

const SERVER_URL: &str = "ws://127.0.0.1:8080";
// Shared command queue file path
const QUEUE_FILE_PATH: &str = "/Users/augustusv/Desktop/Development/Feedback/localhost-sandbox/command_queue.txt";

fn main() {
    println!("==================================================");
    println!("Project Feedback: Rust Sandbox Client (Node C)");
    println!("Targeting Shared Queue File: {}", QUEUE_FILE_PATH);
    println!("==================================================");

    let server_url = Url::parse(SERVER_URL).unwrap();

    loop {
        println!("[WS] Connecting to {}...", SERVER_URL);
        match connect(server_url.clone()) {
            Ok((mut socket, response)) => {
                println!("[WS] Connected successfully!");
                println!("[WS] Handshake response HTTP status: {}", response.status());

                // 1. Send registration message to register as Rust client
                let reg = RegisterPayload {
                    msg_type: "register".to_string(),
                    client: "rust".to_string(),
                };
                let reg_json = serde_json::to_string(&reg).unwrap();
                if let Err(e) = socket.send(Message::Text(reg_json)) {
                    eprintln!("[WS ERROR] Failed to send registration: {}", e);
                    thread::sleep(Duration::from_secs(2));
                    continue;
                }
                println!("[WS] Registered client type: 'rust'");

                // 2. Read loop
                loop {
                    match socket.read() {
                        Ok(msg) => {
                            if let Message::Text(text) = msg {
                                // Attempt to parse marker payload
                                if let Ok(marker) = serde_json::from_str::<AddMarkerPayload>(&text) {
                                    if marker.msg_type == "add_marker" {
                                        println!(
                                            "[AGENT RECEIVED] Marker request: \"{}\" at {:.3}s",
                                            marker.comment, marker.seconds
                                        );

                                        // Format message: "seconds:comment\n"
                                        let file_line = format!("{:.3}:{}\n", marker.seconds, marker.comment);

                                        // Append the line to our queue file
                                        match OpenOptions::new()
                                            .create(true)
                                            .append(true)
                                            .open(QUEUE_FILE_PATH)
                                        {
                                            Ok(mut file) => {
                                                if let Err(e) = file.write_all(file_line.as_bytes()) {
                                                    eprintln!("[FILE ERROR] Failed to write to queue file: {}", e);
                                                } else {
                                                    println!(
                                                        "[AGENT FORWARDED] Appended to queue -> \"{:.3}:{}\"",
                                                        marker.seconds, marker.comment
                                                    );
                                                }
                                            }
                                            Err(e) => {
                                                eprintln!("[FILE ERROR] Failed to open queue file: {}", e);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        Err(e) => {
                            eprintln!("[WS ERROR] Connection read error: {}", e);
                            break; // Exit read loop to reconnect
                        }
                    }
                }
            }
            Err(e) => {
                eprintln!("[WS ERROR] Connection failed: {}", e);
                println!("[WS] Retrying in 3 seconds...");
                thread::sleep(Duration::from_secs(3));
            }
        }
    }
}
