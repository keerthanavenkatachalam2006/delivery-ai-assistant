import React, { useState, useEffect } from 'react';
import './App.css';

const App = () => {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [currentView, setCurrentView] = useState('main');

  const quickMessages = [
    'Reached pickup location',
    'Reached delivery location',
    'Delayed due to traffic',
    'Unable to contact customer',
    'Package delivered successfully',
    'Need assistance',
  ];

  const mockDelivery = {
    orderId: 'D001',
    customerName: 'John Doe',
    address: '123 Main Street, City, State 12345',
    status: 'In Transit',
    remainingDeliveries: 3,
    eta: '15 min',
  };

  // Mock voice recognition
  const startListening = () => {
    setIsListening(true);
    // Simulate voice input after 2 seconds
    setTimeout(() => {
      setIsListening(false);
      processVoiceCommand("What is my next delivery?");
    }, 2000);
  };

  const processVoiceCommand = async (text) => {
    setIsProcessing(true);
    
    const response = await processDeliveryIntent(text);
    
    setChatMessages(prev => [
      ...prev,
      {
        id: Date.now(),
        text: text,
        isUser: true,
        timestamp: new Date(),
      },
      {
        id: Date.now() + 1,
        text: response,
        isUser: false,
        timestamp: new Date(),
      }
    ]);
    
    speak(response);
    setIsProcessing(false);
  };

  const processDeliveryIntent = async (text) => {
    const lowerText = text.toLowerCase();
    
    if (!isDeliveryRelated(lowerText)) {
      return "I can help only with delivery-related tasks. Please ask about your deliveries, orders, or delivery status.";
    }
    
    if (lowerText.includes('next delivery') || lowerText.includes('next order')) {
      return `Your next delivery is order D002 to Jane Smith at 456 Oak Avenue. Package type: Documents. ETA: 30 minutes.`;
    }
    
    if (lowerText.includes('current order') || lowerText.includes('current delivery')) {
      return `Current order ${mockDelivery.orderId} to ${mockDelivery.customerName} at ${mockDelivery.address}. Status: ${mockDelivery.status}. Package: Electronics.`;
    }
    
    if (lowerText.includes('status')) {
      return `You have ${mockDelivery.remainingDeliveries} deliveries remaining today. Current: ${mockDelivery.status}.`;
    }
    
    if (lowerText.includes('navigate') || lowerText.includes('directions')) {
      return `Navigate to ${mockDelivery.address}. Opening navigation app now.`;
    }
    
    if (lowerText.includes('delayed') || lowerText.includes('traffic')) {
      return "Delay reported due to traffic. Customer and dispatch have been notified. Updated ETA: 25 minutes.";
    }
    
    return "I understand you're asking about deliveries. You can ask about your next delivery, current order status, or navigation.";
  };

  const isDeliveryRelated = (text) => {
    const deliveryKeywords = [
      'delivery', 'order', 'package', 'pickup', 'drop', 'customer',
      'address', 'navigate', 'route', 'status', 'delivered', 'delayed',
      'traffic', 'location', 'next', 'current', 'complete', 'finish'
    ];
    
    return deliveryKeywords.some(keyword => text.includes(keyword));
  };

  const speak = (text) => {
    setIsSpeaking(true);
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.onend = () => setIsSpeaking(false);
      speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => setIsSpeaking(false), 2000);
    }
  };

  const sendQuickMessage = (message) => {
    setChatMessages(prev => [
      ...prev,
      {
        id: Date.now(),
        text: `Quick message sent: ${message}`,
        isUser: false,
        timestamp: new Date(),
      }
    ]);
    speak(`Message sent: ${message}`);
  };

  const sendChatMessage = () => {
    if (inputText.trim()) {
      processVoiceCommand(inputText.trim());
      setInputText('');
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🚚 Delivery AI Assistant</h1>
        <div className="nav-buttons">
          <button 
            className={currentView === 'main' ? 'active' : ''}
            onClick={() => setCurrentView('main')}
          >
            Voice Assistant
          </button>
          <button 
            className={currentView === 'chat' ? 'active' : ''}
            onClick={() => setCurrentView('chat')}
          >
            Chat
          </button>
        </div>
      </header>

      {currentView === 'main' ? (
        <div className="main-view">
          {/* Delivery Status */}
          <div className="delivery-status">
            <div className="status-header">
              <h2>Current Delivery</h2>
              <span className="status-badge">In Transit</span>
            </div>
            <div className="order-info">
              <div className="order-number">Order #{mockDelivery.orderId}</div>
              <div className="customer-name">{mockDelivery.customerName}</div>
              <div className="address">{mockDelivery.address}</div>
            </div>
            <div className="stats-row">
              <div className="stat-item">
                <div className="stat-value">{mockDelivery.remainingDeliveries}</div>
                <div className="stat-label">Remaining</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{mockDelivery.eta}</div>
                <div className="stat-label">ETA</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">🚚</div>
                <div className="stat-label">Active</div>
              </div>
            </div>
          </div>

          {/* Voice Assistant */}
          <div className="voice-section">
            <h2>Voice Assistant</h2>
            <p>Click and speak for hands-free delivery assistance</p>
            
            <div className="voice-button-container">
              <div className={`voice-button ${isListening ? 'listening' : ''}`}>
                <button 
                  className="voice-btn"
                  onClick={startListening}
                  disabled={isListening || isProcessing}
                >
                  {isListening ? '🎤' : '🎙️'}
                </button>
              </div>
              
              <div className="voice-status">
                {isListening && <div className="status-text">🎤 Listening...</div>}
                {isProcessing && <div className="status-text">🤔 Processing...</div>}
                {isSpeaking && <div className="status-text">🔊 Speaking...</div>}
              </div>
            </div>
          </div>

          {/* Quick Messages */}
          <div className="quick-messages">
            <h3>Quick Messages</h3>
            <div className="message-buttons">
              {quickMessages.map((message, index) => (
                <button
                  key={index}
                  className="quick-message-btn"
                  onClick={() => sendQuickMessage(message)}
                >
                  {message}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Commands Help */}
          <div className="help-section">
            <h3>Voice Commands</h3>
            <ul>
              <li>"What is my next delivery?"</li>
              <li>"Mark order as delivered"</li>
              <li>"Send message: delayed due to traffic"</li>
              <li>"Navigate to next stop"</li>
              <li>"What is my delivery status?"</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="chat-view">
          <div className="chat-messages">
            {chatMessages.length === 0 ? (
              <div className="empty-state">
                <h2>💬 Chat Assistant</h2>
                <p>Ask me about your deliveries, orders, or any delivery-related questions.</p>
                <div className="example-questions">
                  <h4>Try asking:</h4>
                  <ul>
                    <li>"Show customer address"</li>
                    <li>"What is my delivery status?"</li>
                    <li>"Why is this order delayed?"</li>
                    <li>"How many deliveries left?"</li>
                  </ul>
                </div>
              </div>
            ) : (
              chatMessages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${message.isUser ? 'user-message' : 'assistant-message'}`}
                >
                  <div className="message-text">{message.text}</div>
                  <div className="message-time">
                    {message.timestamp.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="chat-input">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about your deliveries..."
              onKeyPress={(e) => e.key === 'Enter' && sendChatMessage()}
              disabled={isProcessing}
            />
            <button
              onClick={sendChatMessage}
              disabled={!inputText.trim() || isProcessing}
              className="send-btn"
            >
              {isProcessing ? '⏳' : '➤'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;