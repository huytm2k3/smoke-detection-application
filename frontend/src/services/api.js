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

export const uploadVideo = (file, onFrame, onComplete, onError) => {
  const formData = new FormData();
  formData.append('file', file);

  const eventSource = new EventSource(`${API_BASE_URL}/api/detect/video`);

  // Since EventSource doesn't support POST, we'll use fetch with ReadableStream
  // Actually, let's use a different approach - fetch with streaming
  return fetch(`${API_BASE_URL}/api/detect/video`, {
    method: 'POST',
    body: formData,
  }).then(response => {
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    const processStream = () => {
      reader.read().then(({ done, value }) => {
        if (done) {
          if (onComplete) onComplete();
          return;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (onFrame) onFrame(data);
            } catch (e) {
              console.error('Error parsing SSE data:', e);
            }
          }
        }

        processStream();
      });
    };

    processStream();
  }).catch(error => {
    if (onError) onError(error);
    throw error;
  });
};

export const detectRTSP = async (url) => {
  const response = await api.post('/api/detect/rtsp', { url });
  return response.data;
};

export default api;
