# **TECHNICAL REQUIREMENTS DOCUMENT** 

*Audience: Lead Engineers, C++ Developers, Cloud Architects*

### **3.1 System Architecture: The "Dual-Engine" Framework**

To bypass strict VST3/AU/AAX sandboxing and avoid the instability of ARA 2, the system relies on three distinct computational nodes operating concurrently.

#### **Node A: Cloud Infrastructure (The Database & Player)**

* **Frontend:** Next.js (React) hosted on Vercel for high-speed edge delivery.  
* **Backend/Database:** Supabase (PostgreSQL) handling real-time comment synchronization (Row Level Security enabled).  
* **Audio Storage:** AWS S3 buckets (or Cloudflare R2 to minimize egress fees). Uses HLS (HTTP Live Streaming) for instant web playback and encrypted storage for high-res WAVs.  
* **Protocol:** Exposes a secure WebSocket (WSS) endpoint for bidirectional data flow.

#### **Node B: The Master Bus Plugin (C++ / JUCE)**

* **Format:** VST3, AU, AAX (Apple Silicon & Windows 64-bit native).  
* **Function:** Sits on the DAW master fader. It does **not** process audio or write markers. It calls AudioPlayHead::CurrentPositionInfo to read exact sample position, SMPTE time, and BPM.  
* **Communication:** Establishes a local IPC socket (e.g., localhost UDP or WebSockets on port 11000\) to Node C.

#### **Node C: Native Desktop Sync Agent (Rust or Go)**

* **Function:** A lightweight desktop daemon (macOS & Windows) that acts as the translation bridge. *Note: Built in Rust via Tauri for memory safety and \<50MB RAM footprint.*  
* **Data Routing:**  
  1. Listens to Node A (Cloud) for new client comments.  
  2. Listens to Node B (Plugin) for current playhead position and latency offset.  
  3. Translates Cloud Comment \+ Latency Offset into a precise timeline coordinate.  
  4. Pushes the coordinate into the DAW via targeted SDKs.

### **3.2 DAW Scripting Integration Protocols (The Core Tech Moat)**

Because there is no standardized cross-DAW API, the Rust Desktop Agent must execute customized protocols tailored to each host:

| DAW | Protocol / Technology | Implementation Logic | Target Phase |
| :---- | :---- | :---- | :---- |
| **Reaper** | ReaScript API (Local C++/Lua) | Agent executes reaper.AddProjectMarker2(project, isrgn, pos, rgnend, name, color). Highly stable. | MVP |
| **Pro Tools** | PT Scripting SDK (2023.6+) | Agent authenticates via Avid Dev Certificate over gRPC. Calls CreateMemoryLocation with timestamp and comment string. | Alpha |
| **Ableton Live** | Python MIDI Remote Script | Agent pushes UDP packet to localhost. Python script catches packet, triggers /live/song/cue\_point/add. | Beta |
| **Logic Pro** | Virtual OSC Control Surface | Agent emulates an OSC network device. Triggers native Logic Key Commands via UDP to instantiate and rename markers. | Beta |

### 

### **3.3 Latency & Plugin Delay Compensation (PDC) Handling**

*Requirement:* A comment placed at 01:23.400 on the web player must land precisely at 01:23.400 in the DAW timeline, regardless of how much latency the engineer's mastering chain introduces.

* **The Math:** The JUCE plugin must actively poll getLatencyInSamples() from the DAW host.  
* **Execution:** Timeline\_Target \= Web\_Timestamp \- (Plugin\_Latency / Sample\_Rate). The Desktop Agent applies this offset before writing the marker to ensure sample-accurate visual placement.

### **3.4 Security, Privacy & OS Compliance**

* **OS Sandboxing:** The macOS Desktop Agent must be properly signed and notarized by Apple. It must request explicit OS permissions for "Accessibility" and "Automation" upon installation to ensure it has the rights to send commands to the DAW environments.  
* **Local IPC Security:** The local WebSocket between the Plugin and Desktop Agent must validate origin and bind strictly to localhost (127.0.0.1) to prevent unauthorized local applications (or malicious websites) from reading transport data.  
* **Audio Assets:** Original WAV uploads are never public. URLs generated for the client web player use expiring, presigned AWS tokens (e.g., 60-minute expiry).

