/**
 * Lumina Study Tracker - Application Core
 */

// Application State
const appState = {
  sessions: [],
  activeSessionId: null
};

// YouTube Player Instance
let ytPlayer = null;
let ytPlayerReady = false;
let timeTrackingInterval = null;

// Mock / Sample Data for First-Time Users
const SAMPLE_VIDEO_URL = 'https://www.youtube.com/watch?v=PkZNo7MFNFg';
const SAMPLE_VIDEO_TITLE = 'JavaScript Programming Course for Beginners';
const SAMPLE_DESCRIPTION = `00:00 - Introduction
05:15 - What is JavaScript?
12:45 - Setting up the environment
22:10 - Variables & Data Types
38:55 - Functions & Scope
52:30 - DOM Manipulation
1:15:00 - Build a Simple Project
1:30:15 - Outro & Next Steps`;

// Helper: Formats seconds to HH:MM:SS or MM:SS
function formatSeconds(totalSeconds) {
  if (isNaN(totalSeconds) || totalSeconds < 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// Helper: Parses HH:MM:SS or MM:SS to seconds
function parseTimeToSeconds(timeStr) {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  if (parts.length === 3) {
    const h = parseInt(parts[0], 10) || 0;
    const m = parseInt(parts[1], 10) || 0;
    const s = parseInt(parts[2], 10) || 0;
    return h * 3600 + m * 60 + s;
  } else if (parts.length === 2) {
    const m = parseInt(parts[0], 10) || 0;
    const s = parseInt(parts[1], 10) || 0;
    return m * 60 + s;
  } else if (parts.length === 1) {
    const s = parseInt(parts[0], 10) || 0;
    return s;
  }
  return 0;
}

// Helper: Extracts YouTube Video ID from any URL format
function extractYoutubeVideoId(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

// Helper: Generate Unique ID
function generateUniqueId() {
  return 'id_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

// Initialise App
document.addEventListener('DOMContentLoaded', () => {
  loadDataFromStorage();
  initEventListeners();
  
  // Register Service Worker for PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => console.log('[PWA] Service Worker registered scope:', reg.scope))
        .catch((err) => console.warn('[PWA] Service Worker registration failed:', err));
    });
  }
  
  // If no sessions, create sample session
  if (appState.sessions.length === 0) {
    createSampleSession();
  } else {
    loadSession(appState.activeSessionId || appState.sessions[0].id);
  }
  
  renderSessionsList();
});

// Load App Data from localStorage
function loadDataFromStorage() {
  try {
    const saved = localStorage.getItem('lumina_study_tracker_data');
    if (saved) {
      const parsed = JSON.parse(saved);
      appState.sessions = parsed.sessions || [];
      appState.activeSessionId = parsed.activeSessionId || null;
    }
  } catch (e) {
    console.error('Failed to load study tracker state:', e);
  }
}

// Save App Data to localStorage
function saveState() {
  try {
    localStorage.setItem('lumina_study_tracker_data', JSON.stringify({
      sessions: appState.sessions,
      activeSessionId: appState.activeSessionId
    }));
  } catch (e) {
    console.error('Failed to save study tracker state:', e);
  }
}

// Create a Default Sample Session
function createSampleSession() {
  const sampleSession = {
    id: generateUniqueId(),
    title: SAMPLE_VIDEO_TITLE,
    youtubeUrl: SAMPLE_VIDEO_URL,
    videoId: extractYoutubeVideoId(SAMPLE_VIDEO_URL),
    description: SAMPLE_DESCRIPTION,
    tasks: parseDescriptionToTasks(SAMPLE_DESCRIPTION),
    notes: [
      {
        id: generateUniqueId(),
        time: 5,
        timestampStr: '00:05',
        text: 'This covers what JS is, including high-level overview and runtime context.'
      },
      {
        id: generateUniqueId(),
        time: 765,
        timestampStr: '12:45',
        text: 'Installation of Node.js and VS Code setups.'
      }
    ]
  };
  
  appState.sessions.push(sampleSession);
  appState.activeSessionId = sampleSession.id;
  saveState();
  loadSession(sampleSession.id);
}

// Parse Description text block into structured tasks
function parseDescriptionToTasks(text) {
  if (!text) return [];
  const lines = text.split('\n');
  const tasks = [];
  // Matches hh:mm:ss or mm:ss
  const regex = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})/g;
  
  for (const line of lines) {
    regex.lastIndex = 0;
    const match = regex.exec(line);
    if (match) {
      const timestampStr = match[0];
      const hours = match[1] ? parseInt(match[1], 10) : 0;
      const minutes = parseInt(match[2], 10) || 0;
      const seconds = parseInt(match[3], 10) || 0;
      const totalSeconds = hours * 3600 + minutes * 60 + seconds;
      
      // Extract title by cleaning timestamps and separators
      let title = line.replace(timestampStr, '').trim();
      // Remove leading/trailing symbols like -, [, ], :, |, ( )
      title = title.replace(/^[\s\-:|[\]()]+/g, '').replace(/[\s\-:|[\]()]+$/g, '').trim();
      
      if (!title) {
        title = `Study Milestone at ${timestampStr}`;
      }
      
      tasks.push({
        id: generateUniqueId(),
        time: totalSeconds,
        timestampStr: timestampStr,
        title: title,
        done: false
      });
    }
  }
  
  // Return sorted chronologically
  return tasks.sort((a, b) => a.time - b.time);
}

// Load a specific Session into Workspace
function loadSession(sessionId) {
  const session = appState.sessions.find(s => s.id === sessionId);
  if (!session) return;
  
  appState.activeSessionId = sessionId;
  saveState();
  
  // Update UI headers
  document.getElementById('currentSessionTitle').textContent = session.title;
  document.getElementById('youtubeUrl').value = session.youtubeUrl;
  document.getElementById('videoDescription').value = session.description;
  document.getElementById('playerVideoTitle').textContent = session.title;
  
  // Load YouTube Player
  loadYoutubeIframe(session.videoId);
  
  // Render subcomponents
  renderChecklist();
  renderNotesList();
  renderSessionsList();
  updateProgressPercent();
}

// Initialize YouTube Player API Call
function loadYoutubeIframe(videoId) {
  // Clear any existing time tracker
  if (timeTrackingInterval) {
    clearInterval(timeTrackingInterval);
  }
  
  const playerContainer = document.getElementById('youtubePlayerPlaceholder');
  playerContainer.innerHTML = ''; // Clear fallback or existing iframe
  
  if (!videoId) {
    playerContainer.innerHTML = `
      <div class="player-fallback-content">
        <i class="fa-brands fa-youtube fallback-logo"></i>
        <p>No valid video source loaded. Enter a URL above.</p>
      </div>`;
    return;
  }

  // Create iframe element directly for API initialization
  const iframe = document.createElement('iframe');
  iframe.id = 'ytPlayerIframe';
  iframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&origin=${window.location.origin}&rel=0`;
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
  iframe.allowFullscreen = true;
  playerContainer.appendChild(iframe);

  // Initialize YT Player
  // If the API script is loaded and YT object exists
  if (window.YT && window.YT.Player) {
    initYTPlayerObject();
  }
}

// Helper to bind the player wrapper
function initYTPlayerObject() {
  ytPlayerReady = false;
  ytPlayer = new window.YT.Player('ytPlayerIframe', {
    events: {
      'onReady': onPlayerReady,
      'onStateChange': onPlayerStateChange
    }
  });
}

// YouTube Player Events
function onPlayerReady(event) {
  ytPlayerReady = true;
  startTimeTracker();
}

function onPlayerStateChange(event) {
  // If playing, double check tracking is active
  if (event.data === window.YT.PlayerState.PLAYING) {
    startTimeTracker();
  } else {
    stopTimeTracker();
  }
}

// Global Youtube API Ready callback (requested by script loading)
window.onYouTubeIframeAPIReady = function() {
  if (appState.activeSessionId) {
    const session = appState.sessions.find(s => s.id === appState.activeSessionId);
    if (session && session.videoId) {
      initYTPlayerObject();
    }
  }
};

// Timeline Clock Tracker
function startTimeTracker() {
  if (timeTrackingInterval) clearInterval(timeTrackingInterval);
  
  timeTrackingInterval = setInterval(() => {
    if (ytPlayerReady && ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
      try {
        const currentTime = ytPlayer.getCurrentTime();
        document.getElementById('currentTimeBadge').textContent = formatSeconds(currentTime);
        highlightActiveTask(currentTime);
      } catch (err) {
        console.warn('Could not read player current time', err);
      }
    }
  }, 500);
}

function stopTimeTracker() {
  if (timeTrackingInterval) {
    clearInterval(timeTrackingInterval);
    timeTrackingInterval = null;
  }
}

// Seek Player to Time
function seekTo(seconds) {
  if (ytPlayerReady && ytPlayer && typeof ytPlayer.seekTo === 'function') {
    ytPlayer.seekTo(seconds, true);
    // Auto play if paused
    if (typeof ytPlayer.playVideo === 'function') {
      ytPlayer.playVideo();
    }
  } else {
    // If not ready, alerts user or seeks directly in src
    console.log(`Seeking delayed: Player not fully ready yet. Seeding to ${seconds}s.`);
  }
}

// Highlights the chapter matching current playtime
function highlightActiveTask(currentTime) {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session || !session.tasks.length) return;
  
  // Find task we are currently in
  let activeIndex = -1;
  for (let i = 0; i < session.tasks.length; i++) {
    if (currentTime >= session.tasks[i].time) {
      activeIndex = i;
    } else {
      break;
    }
  }
  
  // Update class on table rows
  const rows = document.querySelectorAll('#studyTableBody tr');
  rows.forEach((row, index) => {
    if (index === activeIndex) {
      row.classList.add('active-playing');
      row.style.background = 'rgba(139, 92, 246, 0.08)';
    } else {
      row.classList.remove('active-playing');
      row.style.background = '';
    }
  });
}

// Render Study checklist tasks
function renderChecklist() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  const tbody = document.getElementById('studyTableBody');
  const emptyState = document.getElementById('checklistEmpty');
  
  tbody.innerHTML = '';
  
  if (!session || !session.tasks || session.tasks.length === 0) {
    emptyState.style.display = 'flex';
    document.getElementById('studyTable').style.display = 'none';
    updateProgressPercent();
    return;
  }
  
  emptyState.style.display = 'none';
  document.getElementById('studyTable').style.display = 'table';
  
  // Get search filters
  const searchVal = document.getElementById('searchTasksInput').value.toLowerCase();
  const filterBtn = document.querySelector('.filter-buttons .btn-tab.active');
  const filterType = filterBtn ? filterBtn.getAttribute('data-filter') : 'all';
  
  let displayedCount = 0;
  
  session.tasks.forEach((task, index) => {
    // Check search filter
    if (searchVal && !task.title.toLowerCase().includes(searchVal)) return;
    
    // Check tab filter
    if (filterType === 'active' && task.done) return;
    if (filterType === 'completed' && !task.done) return;
    
    displayedCount++;
    
    const tr = document.createElement('tr');
    if (task.done) tr.classList.add('row-completed');
    tr.setAttribute('data-id', task.id);
    
    tr.innerHTML = `
      <td>
        <label class="custom-checkbox-container" aria-label="Toggle task status">
          <input type="checkbox" ${task.done ? 'checked' : ''} onchange="toggleTaskStatus('${session.id}', '${task.id}')">
          <span class="custom-checkbox-marker"></span>
        </label>
      </td>
      <td>
        <button class="timestamp-pill" onclick="seekTo(${task.time})" title="Seek Player to ${task.timestampStr}">
          <i class="fa-solid fa-play"></i> ${task.timestampStr}
        </button>
      </td>
      <td>
        <span class="task-title">${escapeHTML(task.title)}</span>
      </td>
      <td class="text-right">
        <div class="table-row-actions">
          <button class="btn btn-icon-only btn-sm" onclick="openEditTaskModal(${index})" title="Edit Task">
            <i class="fa-solid fa-pencil"></i>
          </button>
          <button class="btn btn-icon-only btn-sm btn-text-danger" onclick="deleteTask('${session.id}', '${task.id}')" title="Delete Task">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;
    
    tbody.appendChild(tr);
  });
  
  if (displayedCount === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--color-text-muted);">No chapters match your filter.</td></tr>`;
  }
}

// Toggle done state of a checklist task
window.toggleTaskStatus = function(sessionId, taskId) {
  const session = appState.sessions.find(s => s.id === sessionId);
  if (!session) return;
  
  const task = session.tasks.find(t => t.id === taskId);
  if (task) {
    task.done = !task.done;
    saveState();
    
    // Rerender row status styling instead of full rebuild to preserve focus if possible
    const tr = document.querySelector(`tr[data-id="${taskId}"]`);
    if (tr) {
      if (task.done) {
        tr.classList.add('row-completed');
      } else {
        tr.classList.remove('row-completed');
      }
    }
    
    updateProgressPercent();
  }
};

// Update Visual Progress Bar and Stats Card
function updateProgressPercent() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session) return;
  
  const total = session.tasks ? session.tasks.length : 0;
  const done = session.tasks ? session.tasks.filter(t => t.done).length : 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  
  // Update Checklist stats
  document.getElementById('trackerProgressCount').textContent = `${done} of ${total} tasks completed`;
  document.getElementById('trackerProgressPercent').textContent = `${percent}%`;
  document.getElementById('trackerProgressBar').style.width = `${percent}%`;
  
  // Update Global Header stats
  document.getElementById('globalProgressPercent').textContent = `${percent}%`;
  
  // Update session object in sidebar list directly
  const itemProgress = document.getElementById(`sessProgress-${session.id}`);
  if (itemProgress) {
    itemProgress.textContent = `${percent}% Done (${done}/${total})`;
  }
}

// Delete Task from Session
window.deleteTask = function(sessionId, taskId) {
  const session = appState.sessions.find(s => s.id === sessionId);
  if (!session) return;
  
  session.tasks = session.tasks.filter(t => t.id !== taskId);
  saveState();
  renderChecklist();
  updateProgressPercent();
};

// Render Notes Synced List
function renderNotesList() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  const notesUl = document.getElementById('notesList');
  const emptyState = document.getElementById('notesListEmpty');
  
  notesUl.innerHTML = '';
  
  if (!session || !session.notes || session.notes.length === 0) {
    emptyState.style.display = 'flex';
    notesUl.style.display = 'none';
    return;
  }
  
  emptyState.style.display = 'none';
  notesUl.style.display = 'flex';
  
  const searchVal = document.getElementById('searchNotesInput').value.toLowerCase();
  
  // Sort notes by timestamp order
  const sortedNotes = [...session.notes].sort((a, b) => a.time - b.time);
  
  let displayedCount = 0;
  
  sortedNotes.forEach(note => {
    if (searchVal && !note.text.toLowerCase().includes(searchVal)) return;
    
    displayedCount++;
    const li = document.createElement('li');
    li.className = 'note-item';
    li.innerHTML = `
      <div class="note-item-meta">
        <span class="badge badge-purple" onclick="seekTo(${note.time})" title="Seek video to ${note.timestampStr}">
          <i class="fa-solid fa-clock"></i> ${note.timestampStr}
        </span>
        <button class="btn-text-danger" onclick="deleteNote('${session.id}', '${note.id}')" title="Delete Note">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
      <div class="note-item-text">${escapeHTML(note.text)}</div>
    `;
    notesUl.appendChild(li);
  });
  
  if (displayedCount === 0) {
    notesUl.innerHTML = `<li style="text-align: center; color: var(--color-text-muted); font-size: 0.85rem; padding: 12px;">No matching notes found.</li>`;
  }
}

// Delete Note
window.deleteNote = function(sessionId, taskId) {
  const session = appState.sessions.find(s => s.id === sessionId);
  if (!session) return;
  
  session.notes = session.notes.filter(n => n.id !== taskId);
  saveState();
  renderNotesList();
};

// Add New Note Synced to Time
function addNote() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session) return;
  
  const textInput = document.getElementById('noteText');
  const text = textInput.value.trim();
  if (!text) return;
  
  let timeInSeconds = 0;
  if (ytPlayerReady && ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
    try {
      timeInSeconds = Math.floor(ytPlayer.getCurrentTime());
    } catch (e) {
      console.warn('Could not read player state, defaulting note to 0s', e);
    }
  }
  
  const newNote = {
    id: generateUniqueId(),
    time: timeInSeconds,
    timestampStr: formatSeconds(timeInSeconds),
    text: text
  };
  
  if (!session.notes) session.notes = [];
  session.notes.push(newNote);
  saveState();
  
  textInput.value = '';
  renderNotesList();
}

// Render Sessions Sidebar/List
function renderSessionsList() {
  const sessionsUl = document.getElementById('sessionsList');
  const emptyState = document.getElementById('sessionsEmpty');
  
  sessionsUl.innerHTML = '';
  
  if (appState.sessions.length === 0) {
    emptyState.style.display = 'flex';
    return;
  }
  
  emptyState.style.display = 'none';
  
  appState.sessions.forEach(sess => {
    const total = sess.tasks ? sess.tasks.length : 0;
    const done = sess.tasks ? sess.tasks.filter(t => t.done).length : 0;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    
    const li = document.createElement('li');
    li.className = `session-item ${sess.id === appState.activeSessionId ? 'active' : ''}`;
    // Clicking session items loads the session unless they click delete button
    li.addEventListener('click', (e) => {
      if (e.target.closest('.btn-delete-session')) return;
      loadSession(sess.id);
    });
    
    li.innerHTML = `
      <div class="session-item-info">
        <span class="session-item-title" title="${escapeHTML(sess.title)}">${escapeHTML(sess.title)}</span>
        <span class="session-item-sub">
          <i class="fa-solid fa-graduation-cap"></i> 
          <span id="sessProgress-${sess.id}">${percent}% Done (${done}/${total})</span>
        </span>
      </div>
      <div class="session-item-actions">
        <button class="btn btn-icon-only btn-sm btn-delete-session btn-text-danger" title="Delete Session" onclick="event.stopPropagation(); deleteSession('${sess.id}')">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;
    
    sessionsUl.appendChild(li);
  });
}

// Delete Study Session
window.deleteSession = function(sessionId) {
  if (confirm('Are you sure you want to delete this session and all its notes/trackers?')) {
    appState.sessions = appState.sessions.filter(s => s.id !== sessionId);
    
    if (appState.activeSessionId === sessionId) {
      appState.activeSessionId = appState.sessions.length > 0 ? appState.sessions[0].id : null;
    }
    
    saveState();
    
    if (appState.activeSessionId) {
      loadSession(appState.activeSessionId);
    } else {
      // Setup default view when absolutely empty
      document.getElementById('currentSessionTitle').textContent = 'No Session';
      document.getElementById('youtubeUrl').value = '';
      document.getElementById('videoDescription').value = '';
      document.getElementById('playerVideoTitle').textContent = 'No Video';
      loadYoutubeIframe(null);
      renderChecklist();
      renderNotesList();
      renderSessionsList();
    }
  }
};

// Load sample description template into parser input
function loadSampleDescription() {
  document.getElementById('videoDescription').value = SAMPLE_DESCRIPTION;
}

// Parse description input to build chapter tasks
function parseChaptersFromInput() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session) {
    alert('Please create or load a study session first.');
    return;
  }
  
  const descText = document.getElementById('videoDescription').value;
  if (!descText.trim()) {
    alert('Paste text containing timestamps in the text box first.');
    return;
  }
  
  const parsedTasks = parseDescriptionToTasks(descText);
  if (parsedTasks.length === 0) {
    alert('Could not find any timestamps (e.g. 05:12, 1:23:45) in the pasted text.');
    return;
  }
  
  session.description = descText;
  session.tasks = parsedTasks;
  saveState();
  
  renderChecklist();
  updateProgressPercent();
  
  // Collapse input panel to show player
  const inputCardBody = document.getElementById('inputCardBody');
  inputCardBody.classList.add('collapsed');
  inputCardBody.style.display = 'none';
  document.getElementById('btnToggleInputCollapse').querySelector('i').className = 'fa-solid fa-chevron-down';
}

// Manual Task Management Modal
function openAddTaskModal() {
  document.getElementById('modalTitle').textContent = 'Add Study Task';
  document.getElementById('editTaskIndex').value = '';
  document.getElementById('modalTaskTitle').value = '';
  document.getElementById('modalTaskTime').value = formatSeconds(0);
  document.getElementById('modalTaskCompleted').checked = false;
  
  document.getElementById('taskModal').classList.add('active');
}

function openEditTaskModal(index) {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session || !session.tasks[index]) return;
  
  const task = session.tasks[index];
  document.getElementById('modalTitle').textContent = 'Edit Study Task';
  document.getElementById('editTaskIndex').value = index;
  document.getElementById('modalTaskTitle').value = task.title;
  document.getElementById('modalTaskTime').value = task.timestampStr;
  document.getElementById('modalTaskCompleted').checked = task.done;
  
  document.getElementById('taskModal').classList.add('active');
}

function closeTaskModal() {
  document.getElementById('taskModal').classList.remove('active');
}

function saveModalTask() {
  const session = appState.sessions.find(s => s.id === appState.activeSessionId);
  if (!session) return;
  
  const title = document.getElementById('modalTaskTitle').value.trim();
  const timeStr = document.getElementById('modalTaskTime').value.trim();
  const isCompleted = document.getElementById('modalTaskCompleted').checked;
  const editIndexStr = document.getElementById('editTaskIndex').value;
  
  if (!title || !timeStr) {
    alert('Please enter a title and timestamp.');
    return;
  }
  
  const seconds = parseTimeToSeconds(timeStr);
  const formattedTimeStr = formatSeconds(seconds);
  
  if (editIndexStr !== '') {
    // Edit task
    const index = parseInt(editIndexStr, 10);
    if (session.tasks[index]) {
      session.tasks[index].title = title;
      session.tasks[index].time = seconds;
      session.tasks[index].timestampStr = formattedTimeStr;
      session.tasks[index].done = isCompleted;
    }
  } else {
    // Add new task
    session.tasks.push({
      id: generateUniqueId(),
      time: seconds,
      timestampStr: formattedTimeStr,
      title: title,
      done: isCompleted
    });
  }
  
  // Sort tasks chronologically
  session.tasks.sort((a, b) => a.time - b.time);
  saveState();
  closeTaskModal();
  renderChecklist();
  updateProgressPercent();
}

// Core Event Listeners wires
function initEventListeners() {
  // Load Video Button
  document.getElementById('btnLoadVideo').addEventListener('click', () => {
    const url = document.getElementById('youtubeUrl').value.trim();
    const videoId = extractYoutubeVideoId(url);
    
    if (!videoId) {
      alert('Invalid YouTube URL format. Paste a link like https://www.youtube.com/watch?v=... or https://youtu.be/...');
      return;
    }
    
    // Create new session
    const newSession = {
      id: generateUniqueId(),
      title: `Study Session: ${formatSeconds(Date.now() / 1000)}`,
      youtubeUrl: url,
      videoId: videoId,
      description: '',
      tasks: [],
      notes: []
    };
    
    // Fetch video title from user URL as fallback or let them edit later
    appState.sessions.unshift(newSession); // Add to top of list
    appState.activeSessionId = newSession.id;
    saveState();
    loadSession(newSession.id);
    
    // Try to fetch YouTube metadata title if possible (Iframe API ready will do this in player container)
    setTimeout(() => {
      if (ytPlayerReady && ytPlayer && typeof ytPlayer.getVideoData === 'function') {
        const data = ytPlayer.getVideoData();
        if (data && data.title) {
          newSession.title = data.title;
          saveState();
          document.getElementById('currentSessionTitle').textContent = data.title;
          document.getElementById('playerVideoTitle').textContent = data.title;
          renderSessionsList();
        }
      }
    }, 1500);
  });
  
  // Paste Sample Button
  document.getElementById('btnLoadSampleDesc').addEventListener('click', loadSampleDescription);
  
  // Parse Chapters Button
  document.getElementById('btnParseChapters').addEventListener('click', parseChaptersFromInput);
  
  // Add Task Button
  document.getElementById('btnAddTask').addEventListener('click', openAddTaskModal);
  
  // Clear All Tasks Button
  document.getElementById('btnClearTasks').addEventListener('click', () => {
    const session = appState.sessions.find(s => s.id === appState.activeSessionId);
    if (session && session.tasks.length > 0) {
      if (confirm('Clear all chapters and tasks in this checklist?')) {
        session.tasks = [];
        saveState();
        renderChecklist();
        updateProgressPercent();
      }
    }
  });

  // Modal control triggers
  document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', closeTaskModal);
  });
  document.getElementById('btnSaveModal').addEventListener('click', saveModalTask);
  
  // Note inputs (add on button click or pressing enter key)
  document.getElementById('btnAddNote').addEventListener('click', addNote);
  document.getElementById('noteText').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      addNote();
    }
  });
  
  // Filters and search binds
  document.getElementById('searchTasksInput').addEventListener('input', renderChecklist);
  document.getElementById('searchNotesInput').addEventListener('input', renderNotesList);
  
  document.querySelectorAll('.filter-buttons .btn-tab').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.filter-buttons .btn-tab').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      renderChecklist();
    });
  });
  
  // Toggle Input panel collapse
  document.getElementById('btnToggleInputCollapse').addEventListener('click', () => {
    const body = document.getElementById('inputCardBody');
    const icon = document.getElementById('btnToggleInputCollapse').querySelector('i');
    
    if (body.classList.contains('collapsed')) {
      body.classList.remove('collapsed');
      body.style.display = 'block';
      icon.className = 'fa-solid fa-chevron-up';
    } else {
      body.classList.add('collapsed');
      body.style.display = 'none';
      icon.className = 'fa-solid fa-chevron-down';
    }
  });
  
  // Reset App Data
  document.getElementById('btnResetAll').addEventListener('click', (e) => {
    e.preventDefault();
    if (confirm('Are you sure you want to RESET all data? This deletes all custom sessions, checklists, and notes.')) {
      localStorage.removeItem('lumina_study_tracker_data');
      appState.sessions = [];
      appState.activeSessionId = null;
      createSampleSession();
      renderSessionsList();
    }
  });

  // Export JSON Data
  document.getElementById('btnExportData').addEventListener('click', (e) => {
    e.preventDefault();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appState, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `lumina_study_tracker_export_${Date.now()}.json`);
    dlAnchorElem.click();
  });

  // PWA Custom Installation Banner Control
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const installBtn = document.getElementById('btnInstallApp');
    if (installBtn) installBtn.style.display = 'inline-flex';
  });

  document.getElementById('btnInstallApp')?.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        console.log('User accepted the PWA install prompt');
      }
      deferredPrompt = null;
      document.getElementById('btnInstallApp').style.display = 'none';
    }
  });

  window.addEventListener('appinstalled', () => {
    console.log('Lumina PWA was installed successfully');
  });
}

// Helper: Escape HTML strings to prevent XSS issues
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
