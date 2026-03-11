import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'multipart/form-data',
  },
  timeout: 60000,
});

export const uploadImage = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/api/detect/image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
};

export const detectVideo = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/api/detect/video', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 300000,
  });

  return response.data;
};

export const detectRTSP = async (url) => {
  const response = await api.post('/api/detect/rtsp', { url });
  return response.data;
};

export default api;
