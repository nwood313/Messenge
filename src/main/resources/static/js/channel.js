// Constants
const API_ENDPOINTS = {
    CHANNELS: '/channels',
    CREATE_CHANNEL: '/channels/create',
    RENAME_CHANNEL: (id) => `/channels/${id}/rename`,
    SEND_MESSAGE: (id) => `/channels/${id}/messages`,
    DELETE_CHANNEL: (id) => `/channels/${id}`
};

const ERROR_MESSAGES = {
    NETWORK_ERROR: 'Network error occurred. Please try again.',
    SERVER_ERROR: 'Server error occurred. Please try again.',
    INVALID_INPUT: 'Please provide valid input.',
    CHANNEL_EXISTS: 'A channel with this name already exists.'
};

// Theme Management
function initTheme() {
    const theme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const icon = document.querySelector('#theme-toggle i');
    icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

// Utility functions
function showError(message) {
    // TODO: Implement proper error notification system
    console.error(message);
    alert(message);
}

function showLoading(element) {
    element.disabled = true;
    element.dataset.originalText = element.textContent;
    element.textContent = 'Loading...';
}

function hideLoading(element) {
    element.disabled = false;
    element.textContent = element.dataset.originalText;
}

async function fetchWithErrorHandling(url, options) {
    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('Fetch error:', error);
        throw error;
    }
}

// Channel management
async function joinChannel(channelId) {
    // Prevent multiple rapid clicks
    if (window.isSwitchingChannel) {
        return;
    }
    
    // Mark that user has interacted with a channel
    sessionStorage.setItem('hasInteractedWithChannel', 'true');
    // Store current channel before switching
    if (window.currentChannelId) {
        sessionStorage.setItem('previousChannelId', String(window.currentChannelId));
    }
    dismissWelcomeOverlay();
    
    // Show loading state
    showChannelLoading();
    
    try {
        // Fetch channel data via AJAX
        const response = await fetch(`/channels/${channelId}/data`);
        if (!response.ok) {
            throw new Error('Failed to load channel');
        }
        
        const data = await response.json();
        if (data.success) {
            // Update the page without full reload
            updateChannelView(data);
            // Update URL without reload
            window.history.pushState({ channelId: channelId }, '', `/channels/${channelId}`);
            window.currentChannelId = channelId;
            window.currentChannelName = data.channelName;
        } else {
            throw new Error(data.error || 'Failed to load channel');
        }
    } catch (error) {
        console.error('Error loading channel:', error);
        // Fallback to full page reload if AJAX fails
        window.location.href = `/channels/${channelId}`;
    } finally {
        hideChannelLoading();
        window.isSwitchingChannel = false;
    }
}

function showChannelLoading() {
    window.isSwitchingChannel = true;
    const messagesContainer = document.getElementById('messages');
    const mainContent = document.querySelector('.main-content');
    
    if (messagesContainer) {
        messagesContainer.classList.add('loading');
        messagesContainer.style.opacity = '0.5';
    }
    
    if (mainContent) {
        mainContent.classList.add('channel-switching');
    }
}

function hideChannelLoading() {
    const messagesContainer = document.getElementById('messages');
    const mainContent = document.querySelector('.main-content');
    
    if (messagesContainer) {
        messagesContainer.classList.remove('loading');
        messagesContainer.style.opacity = '1';
    }
    
    if (mainContent) {
        mainContent.classList.remove('channel-switching');
    }
}

function updateChannelView(data) {
    // Update channel header
    const channelIcon = document.getElementById('channel-icon');
    const channelTitle = document.getElementById('channel-title-text');
    const messageInput = document.getElementById('message-input');
    const messageForm = document.getElementById('message-form');
    
    if (data.isDM) {
        const otherUsername = getOtherUsernameFromDM(data.channelName, window.username);
        if (channelIcon) channelIcon.className = 'fas fa-user';
        if (channelTitle && otherUsername) channelTitle.textContent = otherUsername;
        if (messageInput) messageInput.placeholder = 'Type a message...';
        
        // Hide edit/delete buttons for DM channels
        const editBtn = document.querySelector('.edit-channel');
        const deleteBtn = document.querySelector('.delete-channel');
        const membersBtn = document.getElementById('showMembersBtn');
        if (editBtn) editBtn.style.display = 'none';
        if (deleteBtn) deleteBtn.style.display = 'none';
        if (membersBtn) membersBtn.style.display = 'none';
    } else {
        if (channelIcon) channelIcon.className = 'fas fa-hashtag';
        if (channelTitle) channelTitle.textContent = data.channelName;
        if (messageInput) messageInput.placeholder = `Message #${data.channelName}`;
        
        // Show and update edit/delete buttons for regular channels
        const editBtn = document.querySelector('.edit-channel');
        const deleteBtn = document.querySelector('.delete-channel');
        const membersBtn = document.getElementById('showMembersBtn');
        if (editBtn) {
            editBtn.style.display = '';
            editBtn.setAttribute('onclick', `editChannelName(event, ${data.channelId})`);
        }
        if (deleteBtn) {
            deleteBtn.style.display = '';
            deleteBtn.setAttribute('onclick', `deleteChannel(${data.channelId})`);
        }
        if (membersBtn) membersBtn.style.display = '';
    }
    
    // Update form data attribute
    if (messageForm) {
        messageForm.setAttribute('data-channel-id', data.channelId);
    }
    
    // Update messages
    const messagesContainer = document.getElementById('messages');
    if (messagesContainer) {
        // Clear existing messages with fade out
        messagesContainer.style.opacity = '0';
        setTimeout(() => {
            messagesContainer.innerHTML = '';
            
            // Add new messages
            if (data.chats && data.chats.length > 0) {
                data.chats.forEach(chat => {
                    appendMessage(chat);
                });
                // Update lastMessageId for polling
                const lastChat = data.chats[data.chats.length - 1];
                if (lastChat && lastChat.messageId) {
                    lastMessageId = lastChat.messageId;
                }
            }
            
            // Scroll to bottom
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            
            // Fade in
            setTimeout(() => {
                messagesContainer.style.opacity = '1';
            }, 50);
        }, 150);
    }
    
    // Update active channel in sidebar
    updateActiveChannel(data.channelId);
}

function updateActiveChannel(activeChannelId) {
    // Remove active class from all channels
    const allChannels = document.querySelectorAll('.channel, .dm-item');
    allChannels.forEach(channel => {
        channel.classList.remove('active');
    });
    
    // Add active class to current channel
    const activeChannel = document.querySelector(`[onclick*="${activeChannelId}"]`);
    if (activeChannel) {
        activeChannel.classList.add('active');
    }
}

async function deleteChannel(channelId) {
    if (!confirm('Are you sure you want to delete this channel?')) {
        return;
    }

    try {
        const response = await fetch(API_ENDPOINTS.DELETE_CHANNEL(channelId), {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            window.location.href = '/channels';
        } else {
            showError(data.error || ERROR_MESSAGES.SERVER_ERROR);
        }
    } catch (error) {
        showError(ERROR_MESSAGES.NETWORK_ERROR);
        console.error("Error deleting channel:", error);
    }
}

function editChannelName(event, channelId) {
    event.stopPropagation();
    const channelTitle = document.querySelector('.channel-title h1');
    const currentName = channelTitle.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentName;
    input.className = 'channel-name-edit';
    
    input.onblur = function() {
        updateChannelName(channelId, this.value);
    };
    
    input.onkeypress = function(e) {
        if (e.key === 'Enter') {
            this.blur();
        }
    };
    
    channelTitle.parentNode.replaceChild(input, channelTitle);
    input.focus();
}

async function updateChannelName(channelId, newName) {
    if (!newName.trim()) {
        showError(ERROR_MESSAGES.INVALID_INPUT);
        return;
    }

    try {
        const data = await fetchWithErrorHandling(API_ENDPOINTS.RENAME_CHANNEL(channelId), {
            method: 'POST',
            body: JSON.stringify({ name: newName.trim() })
        });

        if (data.success) {
            window.location.reload();
        } else {
            showError(data.error || ERROR_MESSAGES.SERVER_ERROR);
        }
    } catch (error) {
        showError(ERROR_MESSAGES.NETWORK_ERROR);
    }
}

// Modal management
function showNewChannelModal() {
    document.getElementById('newChannelModal').style.display = 'flex';
}

function closeNewChannelModal() {
    document.getElementById('newChannelModal').style.display = 'none';
    document.getElementById('newChannelName').value = '';
}

function showMembersModal() {
    const modal = document.getElementById('membersModal');
    modal.style.display = 'flex';
    loadMembers();
    // Remove glow when modal is opened
    const membersBtn = document.getElementById('showMembersBtn');
    if (membersBtn) {
        membersBtn.classList.remove('glowing');
        hasNewUser = false;
    }
}

function closeMembersModal() {
    document.getElementById('membersModal').style.display = 'none';
}

async function loadMembers() {
    try {
        const response = await fetch('/users');
        if (response.ok) {
            const users = await response.json();
            const membersList = document.getElementById('membersList');
            membersList.innerHTML = '';
            
            // Filter out current user
            const filteredUsers = users.filter(user => user.username !== window.username);
            
            if (filteredUsers.length === 0) {
                membersList.innerHTML = '<p style="color: rgba(255, 255, 255, 0.6); text-align: center; padding: 20px;">No other members available</p>';
                return;
            }
            
            filteredUsers.forEach(user => {
                const memberItem = document.createElement('div');
                memberItem.className = 'member-item';
                memberItem.onclick = async () => {
                    await openDMChannel(user.username);
                };
                
                const initials = getInitials(user.username || 'U');
                memberItem.innerHTML = `
                    <div class="member-avatar">${initials}</div>
                    <div class="member-name">${user.username || 'Unknown'}</div>
                `;
                membersList.appendChild(memberItem);
            });
        }
    } catch (error) {
        console.error('Error loading members:', error);
    }
}

// Open or create DM channel with a user
async function openDMChannel(recipientUsername) {
    try {
        const response = await fetch('/channels/dm/create', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ recipientUsername: recipientUsername })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                closeMembersModal();
                dismissWelcomeOverlay();
                // Navigate to the DM channel
                window.location.href = `/channels/${data.channelId}`;
            } else {
                showError(data.error || 'Failed to create DM channel');
            }
        } else {
            showError('Failed to create DM channel');
        }
    } catch (error) {
        console.error('Error creating DM channel:', error);
        showError('Network error while creating DM channel');
    }
}

// Poll for new users
async function pollNewUsers() {
    try {
        const response = await fetch('/users');
        if (response.ok) {
            const users = await response.json();
            const currentUserCount = users.length;
            
            // Check if there's a new user (count increased)
            if (lastUserCount > 0 && currentUserCount > lastUserCount) {
                const membersBtn = document.getElementById('showMembersBtn');
                if (membersBtn && !hasNewUser) {
                    membersBtn.classList.add('glowing');
                    hasNewUser = true;
                }
            }
            
            lastUserCount = currentUserCount;
        }
    } catch (error) {
        console.error('Error polling users:', error);
    }
}

// Add these constants at the top
const POLL_INTERVAL = 500; // 500ms polling interval
let lastMessageId = 0;
let lastUserCount = 0;
let hasNewUser = false;

// Add this function for message polling
async function pollNewMessages() {
    if (!window.currentChannelId) return;
    
    try {
        const response = await fetch(`/channels/${window.currentChannelId}/messages?lastId=${lastMessageId}`);
        const data = await response.json();
        
        if (data.messages && data.messages.length > 0) {
            data.messages.forEach(message => {
                if (message.messageId > lastMessageId) {
                    lastMessageId = message.messageId;
                    appendMessage(message);
                    
                    // Dismiss welcome overlay when new messages arrive
                    dismissWelcomeOverlay();
                    
                    // Show notification if message is from another user
                    if (message.sender && message.sender.username !== window.username) {
                        showNotification(message);
                    }
                }
            });
        }
    } catch (error) {
        console.error('Error polling messages:', error);
    }
}

// Add notification function
function showNotification(message) {
    if (!("Notification" in window)) return;
    
    if (Notification.permission === "granted") {
        new Notification("New Message", {
            body: `${message.sender.username}: ${message.text}`,
            icon: "/images/logo.png"
        });
    } else if (Notification.permission !== "denied") {
        Notification.requestPermission();
    }
}

// Message handling
function getInitials(username) {
    return username
        .split(' ')
        .map(word => word[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
}

// Extract other username from DM channel name
function getOtherUsernameFromDM(dmChannelName, currentUsername) {
    if (!dmChannelName || !dmChannelName.startsWith('DM: ')) {
        return null;
    }
    const usersPart = dmChannelName.substring(4); // Remove "DM: "
    const usernames = usersPart.split(' & ');
    if (usernames.length === 2) {
        if (usernames[0] === currentUsername) {
            return usernames[1];
        } else if (usernames[1] === currentUsername) {
            return usernames[0];
        }
    }
    return null;
}

// Update DM list to show other usernames
function updateDMList() {
    const dmItems = document.querySelectorAll('.dm-item[data-dm-name]');
    dmItems.forEach(item => {
        const dmName = item.getAttribute('data-dm-name');
        const currentUser = item.getAttribute('data-current-user');
        const otherUsername = getOtherUsernameFromDM(dmName, currentUser);
        const usernameSpan = item.querySelector('.dm-username');
        if (usernameSpan && otherUsername) {
            usernameSpan.textContent = otherUsername;
        }
    });
}

// Update channel header for DM channels
function updateChannelHeader() {
    if (!window.currentChannelName) return;
    
    const channelIcon = document.getElementById('channel-icon');
    const channelTitle = document.getElementById('channel-title-text');
    const messageInput = document.getElementById('message-input');
    
    if (window.currentChannelName.startsWith('DM: ')) {
        const otherUsername = getOtherUsernameFromDM(window.currentChannelName, window.username);
        if (channelIcon) {
            channelIcon.className = 'fas fa-user';
        }
        if (channelTitle && otherUsername) {
            channelTitle.textContent = otherUsername;
        }
        if (messageInput) {
            messageInput.placeholder = 'Type a message...';
        }
    } else {
        if (channelIcon) {
            channelIcon.className = 'fas fa-hashtag';
        }
        if (channelTitle) {
            channelTitle.textContent = window.currentChannelName;
        }
        if (messageInput) {
            messageInput.placeholder = `Message #${window.currentChannelName}`;
        }
    }
}

function appendMessage(message) {
    const messagesContainer = document.getElementById('messages');
    const isOwnMessage = message.sender && message.sender.username === window.username;
    
    // Check if we should group with previous message
    const lastMessage = messagesContainer.lastElementChild;
    const shouldGroup = lastMessage && 
                       lastMessage.classList.contains('message') &&
                       lastMessage.dataset.sender === message.sender.username &&
                       (new Date(message.momentInTime) - new Date(lastMessage.dataset.timestamp)) < 300000; // 5 minutes
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isOwnMessage ? 'own-message' : ''} ${shouldGroup ? 'grouped' : ''}`;
    messageDiv.dataset.sender = message.sender.username;
    messageDiv.dataset.timestamp = message.momentInTime;
    
    // Parse the ISO string and convert to local time
    const time = new Date(message.momentInTime);
    const formattedTime = time.toLocaleTimeString('en-US', { 
        hour: 'numeric',
        minute: '2-digit',
        hour12: true 
    }).replace(/^0/, ''); // Remove leading zero from hour
    
    const senderUsername = message.sender ? message.sender.username : 'Unknown';
    messageDiv.innerHTML = `
        ${!shouldGroup ? `<div class="message-avatar">
            ${getInitials(senderUsername)}
        </div>` : ''}
        <div class="message-content">
            ${!shouldGroup ? `<div class="message-header">
                <span class="message-author">${senderUsername}</span>
                <span class="message-time">${formattedTime}</span>
            </div>` : ''}
            <div class="message-text">${message.text}</div>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
}

// Welcome overlay management
function shouldShowWelcomeOverlay() {
    // Check if user has dismissed it before (permanently)
    const dismissed = localStorage.getItem('welcomeOverlayDismissed');
    if (dismissed === 'true') {
        return false;
    }
    
    // Check if overlay was already shown in this session
    const shownThisSession = sessionStorage.getItem('welcomeOverlayShown');
    if (shownThisSession === 'true') {
        return false;
    }
    
    // Check if user has ever interacted with a channel
    // If they have, this is not the first login
    const hasInteracted = sessionStorage.getItem('hasInteractedWithChannel');
    if (hasInteracted === 'true') {
        return false; // User has already interacted, don't show overlay
    }
    
    // Check if we're switching channels (not initial load)
    const previousChannelId = sessionStorage.getItem('previousChannelId');
    const currentChannelId = window.currentChannelId ? String(window.currentChannelId) : null;
    
    // If we have a previous channel ID and it's different from current, we're switching channels
    if (previousChannelId && currentChannelId && previousChannelId !== currentChannelId) {
        // Mark as shown to prevent any flash
        sessionStorage.setItem('welcomeOverlayShown', 'true');
        return false; // Don't show overlay when switching channels
    }
    
    // Check if there are messages in the current channel
    // If messages exist, channel data has populated, so don't show overlay
    const messagesContainer = document.getElementById('messages');
    if (messagesContainer) {
        // Count actual message elements (not just empty divs)
        const messageElements = messagesContainer.querySelectorAll('.message');
        if (messageElements.length > 0) {
            // Channel data has populated, dismiss overlay
            dismissWelcomeOverlay();
            return false;
        }
    }
    
    // Only show overlay on very first load when user hasn't interacted with any channel yet
    return true;
}

function dismissWelcomeOverlay() {
    const overlay = document.getElementById('welcomeOverlay');
    if (overlay) {
        overlay.classList.add('hidden');
        overlay.style.display = 'none';
        localStorage.setItem('welcomeOverlayDismissed', 'true');
        sessionStorage.setItem('welcomeOverlayShown', 'true');
    }
}

function showWelcomeOverlay() {
    const overlay = document.getElementById('welcomeOverlay');
    if (!overlay) return;
    
    if (shouldShowWelcomeOverlay()) {
        overlay.classList.remove('hidden');
        overlay.style.display = 'flex';
        // Mark as shown in this session
        sessionStorage.setItem('welcomeOverlayShown', 'true');
    } else {
        overlay.classList.add('hidden');
        overlay.style.display = 'none';
    }
}

// Update message form handler
document.addEventListener('DOMContentLoaded', function() {
    // Initialize theme
    initTheme();
    
    // Update DM list and channel header
    updateDMList();
    updateChannelHeader();
    
    // Show welcome overlay if needed (check after a small delay to ensure DOM is ready)
    // Note: Overlay should already be hidden by inline script, this just shows it if needed
    setTimeout(() => {
        showWelcomeOverlay();
    }, 100);
    
    // Handle browser back/forward buttons
    window.addEventListener('popstate', function(event) {
        if (event.state && event.state.channelId) {
            joinChannel(event.state.channelId);
        }
    });
    
    // Initialize emoji picker
    const emojiPicker = document.querySelector('emoji-picker');
    const emojiButton = document.querySelector('.emoji-picker-btn');
    const messageInput = document.getElementById('message-input');
    
    if (emojiPicker && emojiButton && messageInput) {
        emojiButton.addEventListener('click', () => {
            const picker = document.getElementById('emoji-picker');
            picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
        });

        emojiPicker.addEventListener('emoji-click', event => {
            messageInput.value += event.detail.unicode;
            messageInput.focus();
        });

        // Close emoji picker when clicking outside
        document.addEventListener('click', (e) => {
            const picker = document.getElementById('emoji-picker');
            if (!picker.contains(e.target) && !emojiButton.contains(e.target)) {
                picker.style.display = 'none';
            }
        });
    }

    // Theme toggle
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    // New channel form
    const newChannelForm = document.getElementById('newChannelForm');
    if (newChannelForm) {
        newChannelForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const submitButton = this.querySelector('button[type="submit"]');
            const channelName = document.getElementById('newChannelName').value.trim();
            
            if (!channelName) {
                showError(ERROR_MESSAGES.INVALID_INPUT);
                return;
            }

            showLoading(submitButton);
            
            try {
                const data = await fetchWithErrorHandling(API_ENDPOINTS.CREATE_CHANNEL, {
                    method: 'POST',
                    body: JSON.stringify({ name: channelName })
                });

                if (data.success) {
                    closeNewChannelModal();
                    dismissWelcomeOverlay();
                    window.location.href = `/channels/${data.channelId}`;
                } else {
                    showError(data.error || ERROR_MESSAGES.SERVER_ERROR);
                }
            } catch (error) {
                showError(ERROR_MESSAGES.NETWORK_ERROR);
            } finally {
                hideLoading(submitButton);
            }
        });
    }

    // Message form
    const messageForm = document.getElementById('message-form');
    if (messageForm && messageInput) {
        messageForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const channelId = this.dataset.channelId;
            const text = messageInput.value.trim();
            
            if (!text) return;
            
            try {
                const now = new Date();
                // Format date to match Java's OffsetDateTime format (yyyy-MM-ddTHH:mm:ssXXX)
                const formattedDate = now.toISOString(); // This includes the timezone offset
                
                const response = await fetch(`/channels/${channelId}/messages`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        text: text,
                        momentInTime: formattedDate,
                        channelId: channelId
                    })
                });

                if (response.ok) {
                    messageInput.value = ''; // Clear the input
                    messageInput.focus(); // Keep focus on input
                    // Dismiss welcome overlay when user sends first message
                    dismissWelcomeOverlay();
                }
            } catch (error) {
                console.error('Error sending message:', error);
            }
        });
    }

    // Fetch messages periodically
    if (window.currentChannelId) {
        setInterval(async () => {
            try {
                const response = await fetch(`/channels/${window.currentChannelId}/get-messages`);
                if (response.ok) {
                    const channels = await response.json();
                    const currentChannel = channels.find(c => c.channelId === window.currentChannelId);
                    if (currentChannel) {
                        const messagesContainer = document.getElementById('messages');
                        messagesContainer.innerHTML = '';
                        currentChannel.chats.forEach(chat => appendMessage(chat));
                        // Dismiss welcome overlay when messages are loaded
                        if (currentChannel.chats.length > 0) {
                            dismissWelcomeOverlay();
                        }
                    }
                }
            } catch (error) {
                console.error('Error fetching messages:', error);
            }
        }, 500); // Fetch every 500 milliseconds
    }

    // Initialize user count and start polling for new users
    pollNewUsers(); // Initial load
    setInterval(pollNewUsers, 2000); // Poll every 2 seconds for new users

    // Close modals when clicking outside
    window.onclick = function(event) {
        const newChannelModal = document.getElementById('newChannelModal');
        const membersModal = document.getElementById('membersModal');
        if (event.target === newChannelModal) {
            closeNewChannelModal();
        }
        if (event.target === membersModal) {
            closeMembersModal();
        }
    }
}); 