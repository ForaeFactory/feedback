-- local_listener.lua
-- Background file-based queue listener for Cockos REAPER
-- Translates entries in a shared file (format: "seconds:comment") into native timeline markers
-- Zero external dependencies (no LuaSocket required)

-- Resolve the folder path where the script is located
local info = debug.getinfo(1, 'S')
local script_path = info.source:sub(2):match("(.*[/\\])")
if not script_path then
  script_path = "./"
end

local queue_path = script_path .. "command_queue.txt"
local processing_path = script_path .. "command_queue_processing.txt"

reaper.ShowConsoleMsg("==================================================\n")
reaper.ShowConsoleMsg("Project Feedback: REAPER Native Queue Listener Active\n")
reaper.ShowConsoleMsg("Monitoring queue: " .. queue_path .. "\n")
reaper.ShowConsoleMsg("==================================================\n")

-- Main defer loop (runs once per frame)
function Loop()
  -- Atomically attempt to rename the queue file to our processing file.
  -- This acts as a lock-free queue, preventing race conditions while the Rust client writes.
  local success, err = os.rename(queue_path, processing_path)
  
  if success then
    -- Open the processing file for reading
    local file = io.open(processing_path, "r")
    if file then
      reaper.ShowConsoleMsg("[QUEUE] Processing new command batch...\n")
      
      for line in file:lines() do
        -- Trim whitespace/newlines
        line = line:gsub("^%s*(.-)%s*$", "%1")
        
        if line ~= "" then
          -- Expected format: "seconds:comment"
          local colonIdx = string.find(line, ":")
          if colonIdx then
            local secsStr = string.sub(line, 1, colonIdx - 1)
            local comment = string.sub(line, colonIdx + 1)
            
            local pos = tonumber(secsStr)
            if pos then
              -- Add marker: reaper.AddProjectMarker2(proj, isrgn, pos, rgnend, name, wantidx, color)
              local markerId = reaper.AddProjectMarker2(0, false, pos, 0, comment, -1, 0)
              reaper.ShowConsoleMsg(string.format("  -> Added marker: [ID: %d] Time: %.3fs | Comment: \"%s\"\n", markerId, pos, comment))
            else
              reaper.ShowConsoleMsg("  -> [ERROR] Invalid timestamp/seconds: " .. tostring(secsStr) .. "\n")
            end
          else
            reaper.ShowConsoleMsg("  -> [ERROR] Malformed line: '" .. line .. "'\n")
          end
        end
      end
      
      file:close()
      
      -- Delete the temporary processing file
      os.remove(processing_path)
      
      -- Force REAPER to redraw the timeline immediately
      reaper.UpdateTimeline()
    end
  end
  
  -- Re-queue the loop for the next frame
  reaper.defer(Loop)
end

-- Start the loop
Loop()
