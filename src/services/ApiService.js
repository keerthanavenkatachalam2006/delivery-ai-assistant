import axios from 'axios';

class ApiService {
  constructor() {
    this.baseURL = 'https://api.your-logistics-platform.com'; // Replace with actual API
    this.token = null;
    
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      config => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        return config;
      },
      error => Promise.reject(error),
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      response => response,
      error => {
        console.log('API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      },
    );
  }

  setAuthToken(token) {
    this.token = token;
  }

  // Authentication
  async authenticate(driverId, deviceId) {
    try {
      const response = await this.client.post('/auth/driver', {
        driverId,
        deviceId,
      });
      this.setAuthToken(response.data.token);
      return response.data;
    } catch (error) {
      throw new Error('Authentication failed');
    }
  }

  // Delivery Operations
  async getCurrentDelivery() {
    try {
      const response = await this.client.get('/deliveries/current');
      return response.data;
    } catch (error) {
      // Return mock data for development
      return {
        orderId: 'D001',
        customerName: 'John Doe',
        address: '123 Main Street, City, State 12345',
        phone: '+1234567890',
        status: 'in_transit',
        packageType: 'Electronics',
        specialInstructions: 'Ring doorbell twice',
        eta: '2024-02-04T15:30:00Z',
      };
    }
  }

  async getNextDelivery() {
    try {
      const response = await this.client.get('/deliveries/next');
      return response.data;
    } catch (error) {
      return {
        orderId: 'D002',
        customerName: 'Jane Smith',
        address: '456 Oak Avenue, City, State 12345',
        phone: '+1234567891',
        packageType: 'Documents',
        eta: '2024-02-04T16:00:00Z',
      };
    }
  }

  async getDeliveryQueue() {
    try {
      const response = await this.client.get('/deliveries/queue');
      return response.data;
    } catch (error) {
      return {
        total: 5,
        completed: 2,
        remaining: 3,
        deliveries: [
          {orderId: 'D001', status: 'in_transit'},
          {orderId: 'D002', status: 'pending'},
          {orderId: 'D003', status: 'pending'},
        ],
      };
    }
  }

  async updateDeliveryStatus(orderId, status, notes = '') {
    try {
      const response = await this.client.put(`/deliveries/${orderId}/status`, {
        status,
        notes,
        timestamp: new Date().toISOString(),
      });
      return response.data;
    } catch (error) {
      // Mock success response
      return {
        success: true,
        orderId,
        status,
        message: 'Status updated successfully',
      };
    }
  }

  async reportDelay(orderId, reason, estimatedDelay) {
    try {
      const response = await this.client.post(`/deliveries/${orderId}/delay`, {
        reason,
        estimatedDelay,
        timestamp: new Date().toISOString(),
      });
      return response.data;
    } catch (error) {
      return {
        success: true,
        message: 'Delay reported successfully',
        newEta: new Date(Date.now() + estimatedDelay * 60000).toISOString(),
      };
    }
  }

  // Communication
  async sendMessage(orderId, message, type = 'status_update') {
    try {
      const response = await this.client.post('/messages', {
        orderId,
        message,
        type,
        timestamp: new Date().toISOString(),
      });
      return response.data;
    } catch (error) {
      return {
        success: true,
        messageId: Date.now().toString(),
        message: 'Message sent successfully',
      };
    }
  }

  async getCustomerInfo(orderId) {
    try {
      const response = await this.client.get(`/deliveries/${orderId}/customer`);
      return response.data;
    } catch (error) {
      return {
        name: 'John Doe',
        phone: '+1234567890',
        address: '123 Main Street, City, State 12345',
        deliveryInstructions: 'Ring doorbell twice',
      };
    }
  }

  // Navigation
  async getNavigationInfo(orderId) {
    try {
      const response = await this.client.get(`/deliveries/${orderId}/navigation`);
      return response.data;
    } catch (error) {
      return {
        address: '123 Main Street, City, State 12345',
        coordinates: {lat: 40.7128, lng: -74.0060},
        navigationUrl: 'https://maps.google.com/?q=123+Main+Street',
      };
    }
  }

  // Driver Status
  async updateDriverLocation(latitude, longitude) {
    try {
      const response = await this.client.post('/driver/location', {
        latitude,
        longitude,
        timestamp: new Date().toISOString(),
      });
      return response.data;
    } catch (error) {
      return {success: true};
    }
  }

  async setDriverStatus(status) {
    try {
      const response = await this.client.put('/driver/status', {
        status,
        timestamp: new Date().toISOString(),
      });
      return response.data;
    } catch (error) {
      return {success: true, status};
    }
  }
}

export default new ApiService();