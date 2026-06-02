# **PRODUCT REQUIREMENTS DOCUMENT**

*Audience: Product Managers, UI/UX Designers, QA Team*

### **2.1 Core User Personas**

1. **The Engineer (Admin):** Focuses on speed, DAW stability, and getting paid. Desires minimal setup, low CPU overhead, and zero browser-babysitting.  
2. **The Client (Reviewer):** Non-technical. Wants a frictionless, zero-login web link that works perfectly on their iPhone or laptop.

### **2.2 Phased Feature Rollout & Acceptance Criteria**

#### **Phase 1: MVP (Internal Testing)**

*Goal: Prove the "Translation Loop" is broken successfully and validate the core Inter-Process Communication (IPC) architecture.*

* **Web Player (Cloud):** Basic web UI. Upload a WAV, play audio, click the waveform to add a timestamped text comment.  
* **Master Bus Plugin:** Lightweight JUCE plugin that only reads the DAW AudioPlayHead (current playback time) and broadcasts it locally.  
* **Desktop Sync Agent:** Background app that connects the cloud database to the local plugin.  
* **DAW Target (Reaper ONLY):** Uses the reaper.AddProjectMarker2() API to inject the cloud comment.  
* *Acceptance Criteria:* A developer can type a comment in Chrome, and a colored marker instantly appears at the correct timecode in Reaper without crashing the host.

#### **Phase 2: Alpha Build (Closed External Testing)**

*Goal: Usability testing with 10-20 high-profile audio professionals working in live client environments.*

* **DAW Target Addition (Pro Tools):** Implement the *Pro Tools Scripting SDK* to inject memory locations (critical for the commercial studio market).  
* **Web Platform Polish:** Introduce Project/Session management (folders, version stacking for Mix v1, v2). Link sharing generation via SMS/Email.  
* **Desktop Agent UI:** Add a system tray/menu bar icon showing connection status (Cloud 🟢 | Plugin 🟢 | DAW 🟢).  
* *Acceptance Criteria:* Testers can complete a full 3-revision mix cycle with a remote client using Pro Tools or Reaper without ever manually entering a marker.

#### **Phase 3: Beta Build (Market Testing)**

*Goal: Scale infrastructure, introduce complex DAW workarounds, and test the business engine with 500+ waitlist users.*

* **DAW Target Addition (Ableton & Logic):** Deploy the Ableton Python UDP script and the Logic Pro OSC Virtual Control Surface workarounds.  
* **The "Invoice Gate":** Integrate Stripe Sandbox. Allow engineers to set a project as "Pending Payment." The client can stream the audio but cannot download the uncompressed WAV until they pay the balance via the web UI.  
* **Offline Caching:** If the engineer's DAW is closed, comments queue in the cloud and instantly "batch sync" the next time the session is opened.  
* *Acceptance Criteria:* Seamless syncing across the "Big 4" DAWs. Successful processing of dummy Stripe transactions resulting in file unlocks.

#### **Phase 4: V1.0 (Fully Functional Release)**

*Goal: Commercial launch, public marketing push, and deployment of premium features.*

* **Loudness Matching (LUFS):** The plugin calculates Integrated LUFS upon upload; the web player automatically level-matches version A vs. version B to prevent volume bias.  
* **Video-Sync Player:** HTML5 video player on the web side synced to the audio timeline for post-production/film users.  
* *Acceptance Criteria:* Public deployment of the subscription paywall and stable cloud streaming for 1,000+ concurrent active sessions.

