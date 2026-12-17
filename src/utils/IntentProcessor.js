import ApiService from '../services/ApiService';

class IntentProcessor {
  constructor() {
    this.deliveryKeywords = [
      'delivery', 'order', 'package', 'pickup', 'drop', 'customer',
      'address', 'navigate', 'route', 'status', 'delivered', 'delayed',
      'traffic', 'location', 'next', 'current', 'complete', 'finish',
      'eta', 'time', 'phone', 'contact', 'call', 'message', 'update'
    ];

    this.intents = {
      GET_NEXT_DELIVERY: ['next delivery', 'next order', 'next stop', 'what\'s next'],
      GET_CURRENT_ORDER: ['current order', 'current delivery', 'this order', 'this delivery'],
      MARK_DELIVERED: ['mark delivered', 'delivered', 'complete', 'finished'],
      GET_STATUS: ['status', 'how many', 'remaining', 'left'],
      NAVIGATE: ['navigate', 'directions', 'route', 'go to', 'drive to'],
      REPORT_DELAY: ['delayed', 'traffic', 'late', 'stuck'],
      GET_CUSTOMER_INFO: ['customer', 'phone', 'contact', 'address'],
      SEND_MESSAGE: ['send message', 'notify', 'tell', 'inform'],
      MARK_PICKUP: ['picked up', 'pickup complete', 'collected'],
      GET_HELP: ['help', 'what can you do', 'commands'],
    };
  }

  isDeliveryRelated(text) {
    const lowerText = text.toLowerCase();
    return this.deliveryKeywords.some(keyword => lowerText.includes(keyword));
  }

  identifyIntent(text) {
    const lowerText = text.toLowerCase();
    
    for (const [intent, patterns] of Object.entries(this.intents)) {
      if (patterns.some(pattern => lowerText.includes(pattern))) {
        return intent;
      }
    }
    
    return 'UNKNOWN';
  }

  async processIntent(text) {
    const lowerText = text.toLowerCase();
    
    // Domain restriction check
    if (!this.isDeliveryRelated(lowerText)) {
      return {
        success: false,
        response: "I can help only with delivery-related tasks. Please ask about your deliveries, orders, or delivery status.",
        shouldSpeak: true,
      };
    }

    const intent = this.identifyIntent(lowerText);
    
    try {
      switch (intent) {
        case 'GET_NEXT_DELIVERY':
          return await this.handleGetNextDelivery();
          
        case 'GET_CURRENT_ORDER':
          return await this.handleGetCurrentOrder();
          
        case 'MARK_DELIVERED':
          return await this.handleMarkDelivered();
          
        case 'GET_STATUS':
          return await this.handleGetStatus();
          
        case 'NAVIGATE':
          return await this.handleNavigate();
          
        case 'REPORT_DELAY':
          return await this.handleReportDelay(lowerText);
          
        case 'GET_CUSTOMER_INFO':
          return await this.handleGetCustomerInfo();
          
        case 'SEND_MESSAGE':
          return await this.handleSendMessage(text);
          
        case 'MARK_PICKUP':
          return await this.handleMarkPickup();
          
        case 'GET_HELP':
          return this.handleGetHelp();
          
        default:
          return {
            success: true,
            response: "I understand you're asking about deliveries. Could you be more specific? You can ask about your next delivery, current order status, or navigation.",
            shouldSpeak: true,
          };
      }
    } catch (error) {
      return {
        success: false,
        response: "Sorry, I encountered an error processing your request. Please try again.",
        shouldSpeak: true,
      };
    }
  }

  async handleGetNextDelivery() {
    const nextDelivery = await ApiService.getNextDelivery();
    return {
      success: true,
      response: `Your next delivery is order ${nextDelivery.orderId} to ${nextDelivery.customerName} at ${nextDelivery.address}. Package type: ${nextDelivery.packageType}.`,
      shouldSpeak: true,
      data: nextDelivery,
    };
  }

  async handleGetCurrentOrder() {
    const currentDelivery = await ApiService.getCurrentDelivery();
    return {
      success: true,
      response: `Current order ${currentDelivery.orderId} to ${currentDelivery.customerName} at ${currentDelivery.address}. Status: ${currentDelivery.status}. Package: ${currentDelivery.packageType}.`,
      shouldSpeak: true,
      data: currentDelivery,
    };
  }

  async handleMarkDelivered() {
    const currentDelivery = await ApiService.getCurrentDelivery();
    const result = await ApiService.updateDeliveryStatus(currentDelivery.orderId, 'delivered');
    
    if (result.success) {
      return {
        success: true,
        response: "Order marked as delivered successfully. Moving to next delivery.",
        shouldSpeak: true,
        data: result,
      };
    } else {
      return {
        success: false,
        response: "Failed to update delivery status. Please try again.",
        shouldSpeak: true,
      };
    }
  }

  async handleGetStatus() {
    const queue = await ApiService.getDeliveryQueue();
    return {
      success: true,
      response: `You have ${queue.remaining} deliveries remaining today. ${queue.completed} completed so far.`,
      shouldSpeak: true,
      data: queue,
    };
  }

  async handleNavigate() {
    const currentDelivery = await ApiService.getCurrentDelivery();
    const navInfo = await ApiService.getNavigationInfo(currentDelivery.orderId);
    
    return {
      success: true,
      response: `Navigate to ${navInfo.address}. Opening navigation app now.`,
      shouldSpeak: true,
      data: navInfo,
      action: 'OPEN_NAVIGATION',
    };
  }

  async handleReportDelay(text) {
    const currentDelivery = await ApiService.getCurrentDelivery();
    let reason = 'Traffic delay';
    let estimatedDelay = 15; // minutes
    
    if (text.includes('traffic')) reason = 'Traffic delay';
    else if (text.includes('weather')) reason = 'Weather conditions';
    else if (text.includes('vehicle')) reason = 'Vehicle issue';
    else if (text.includes('customer')) reason = 'Customer unavailable';
    
    const result = await ApiService.reportDelay(currentDelivery.orderId, reason, estimatedDelay);
    
    return {
      success: true,
      response: `Delay reported: ${reason}. Customer and dispatch have been notified. Updated ETA: ${estimatedDelay} minutes.`,
      shouldSpeak: true,
      data: result,
    };
  }

  async handleGetCustomerInfo() {
    const currentDelivery = await ApiService.getCurrentDelivery();
    const customerInfo = await ApiService.getCustomerInfo(currentDelivery.orderId);
    
    return {
      success: true,
      response: `Customer: ${customerInfo.name}. Phone: ${customerInfo.phone}. Address: ${customerInfo.address}. ${customerInfo.deliveryInstructions ? 'Instructions: ' + customerInfo.deliveryInstructions : ''}`,
      shouldSpeak: true,
      data: customerInfo,
    };
  }

  async handleSendMessage(text) {
    const currentDelivery = await ApiService.getCurrentDelivery();
    
    // Extract message from voice command
    let message = 'Status update from driver';
    const messageMatch = text.match(/send message[:\s]+(.+)/i);
    if (messageMatch) {
      message = messageMatch[1];
    }
    
    const result = await ApiService.sendMessage(currentDelivery.orderId, message);
    
    return {
      success: true,
      response: `Message sent: "${message}"`,
      shouldSpeak: true,
      data: result,
    };
  }

  async handleMarkPickup() {
    const currentDelivery = await ApiService.getCurrentDelivery();
    const result = await ApiService.updateDeliveryStatus(currentDelivery.orderId, 'picked_up');
    
    return {
      success: true,
      response: "Package picked up successfully. Proceeding to delivery location.",
      shouldSpeak: true,
      data: result,
    };
  }

  handleGetHelp() {
    const helpText = `I can help you with delivery tasks. Try saying:
    - What is my next delivery?
    - Mark order as delivered
    - Send message: delayed due to traffic
    - Navigate to next stop
    - What is my delivery status?
    - Get customer information
    - Report delay due to traffic`;
    
    return {
      success: true,
      response: helpText,
      shouldSpeak: true,
    };
  }
}

export default new IntentProcessor();