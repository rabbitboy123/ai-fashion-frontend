import apiInstance from './api';
import { API_ENDPOINTS } from '@/constants/apiEndpoints';

export const aiService = {
  async getRecommendation(preferences) {
    const response = await apiInstance.post(API_ENDPOINTS.AI.RECOMMEND, preferences);
    const recommendation = response.data?.data;
    if (typeof recommendation?.advice !== 'string' || !Array.isArray(recommendation.items)) {
      throw new Error('Phản hồi tư vấn không hợp lệ.');
    }
    return recommendation;
  },

  async getHistory() {
    const response = await apiInstance.get(API_ENDPOINTS.AI.HISTORY);
    const history = response.data?.data;
    if (!Array.isArray(history)) {
      throw new Error('Phản hồi lịch sử tư vấn không hợp lệ.');
    }
    return history;
  },
};
