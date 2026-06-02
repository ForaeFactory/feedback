# Phase 0: Foundation & Environment (Lean MVP Blueprint)

## 1. Context for Development Agents

**Project Name:** Project Feedback
**Product Vision:** A B2B SaaS platform that syncs web-based client audio feedback directly into a native DAW timeline (e.g., Reaper, Pro Tools) using a Dual-Engine architecture (Master Bus Plugin + Native Desktop Agent).
**Phase 0 Objective:** Prove the core Inter-Process Communication (IPC) and "Translation Loop" (Web -> OS -> DAW) with absolute zero infrastructure cost.
**Strict Constraint:** Do not provision paid cloud infrastructure. Utilize local environments and generous free tiers (Firebase Spark, Vercel Hobby) to validate the MVP.

## 2. The $0 Lean Tech Stack

To maintain a $0 monthly burn rate while validating real-time database synchronization, the stack is strictly defined as:

* **Frontend Web App:** Next.js deployed via **Vercel (Hobby Tier)**.

* **Database & Sync:** **Firebase (Spark Plan)**. Utilizes Firestore for real-time WSS sync (Free tier limit: 50,000 reads / 20,000 writes per day).

* **Audio Storage:** **Firebase Storage (Free Tier)**. *MVP Hack: Do not upload uncompressed 24-bit WAVs yet. Use highly compressed 320kbps MP3s (max 5GB total storage) to prove the visual waveform sync.*

* **Desktop Sync Agent:** **Rust (via Tauri)**. Chosen for memory safety and an ultra-lightweight (<50MB) footprint.

* **Master Bus Plugin:** **C++ (via JUCE Framework)**. VST3/AU/AAX formats.

* **DAW Target (MVP):** **Cockos Reaper**. Chosen for its open, highly accessible C++/Lua scripting API.

## 3. Step-by-Step Implementation Plan

### Step 1: The "Localhost" Sandbox (Immediate Proof of Concept)

*Goal: Prove the OS-to-DAW API bridge works offline before introducing cloud latency or Firebase configuration.*

1. **Local Node Server (Node A):** Spin up a basic Node.js WebSocket server running on `localhost:8080`. Serve a raw HTML page with a text input box and a "Send" button.

2. **Rust Agent (Node C):** Configure the Tauri desktop agent to connect to `ws://localhost:8080`.

3. **The API Bridge:** Hardcode the Rust agent to execute the Reaper API command: `reaper.AddProjectMarker2(project, isrgn, pos, rgnend, name, color)`.

4. **Execution:** The developer types "Vocals too loud" into the local HTML page. The payload hits the local Node server, bounces to the Rust agent, and drops the marker into an active Reaper session.

### Step 2: Google Cloud Infrastructure Standup

*Goal: Replace the local Node server with production-ready, scalable free-tier cloud services.*

1. **Initialize Next.js:** Build the core web application and deploy it via Vercel.

2. **Integrate Firebase:** Connect the Next.js app to a Firebase Spark project. Configure Firestore to handle real-time document creation (client comments).

3. **Update Rust Agent:** Swap the local WebSocket listener for the Firebase Admin SDK (or standard REST/gRPC endpoints) so the OS agent listens directly to the Firestore database for `onSnapshot` changes.

### Step 3: Desktop Agent Boilerplate (Rust/Tauri)

*Goal: Solidify the background daemon.*

1. Configure OS permissions. The macOS build must request explicit OS "Accessibility" and "Automation" permissions upon installation to allow DAW scripting.

2. Establish a local network listener (e.g., local WebSocket on port `11000`) designed exclusively to listen for the upcoming JUCE plugin's playhead data.

### Step 4: Master Bus Plugin Boilerplate (C++/JUCE)

*Goal: Build the "Ears" of the operation.*

1. Generate a blank JUCE audio plugin template.

2. Implement the `AudioPlayHead` call to continuously read the host DAW's sample position, SMPTE time, and BPM.

3. Implement a local WebSocket client within the plugin to broadcast this playhead data out to the Rust Agent on port `11000`.

## 4. Testing Methodology: The "Hello World" Protocol

To successfully exit Phase 0, developers must validate bidirectional data flow across the three nodes using strict JSON payloads.

### Test 1: Cloud-to-Plugin Flow (Simulating Client Feedback)

1. **Trigger:** Developer manually injects a document into Firestore:

```json
   { "timestamp": "00:30.000", "comment": "Hello World" }
```

2. Agent Verification: The Rust Agent catches the Firestore update. Terminal must output: [AGENT RECEIVED]: "Hello World" at 00:30.000.

3. Plugin Verification: The Rust Agent forwards the payload via localhost. The JUCE Plugin debug UI must output: [PLUGIN RECEIVED]: "Hello World".

### Test 2: Plugin-to-Cloud Flow (Simulating Playhead Tracking)

1. Trigger: Developer clicks a dummy "Play" button on the JUCE Plugin debug UI, generating:

```json
{ "current_time": "01:45.000" }
```

2. Agent Verification: Rust Agent catches the local broadcast and outputs: [AGENT RECEIVED]: Playhead at 01:45.000.

3. Cloud Verification: Rust Agent pushes the data to Firestore. The Next.js web app must instantly update the UI state to reflect the new playhead position.