import { useState, useRef } from 'react';
import ImageUpload from '../components/ImageUpload';
import ResultDisplay from '../components/ResultDisplay';
import VideoPlayer from '../components/VideoPlayer';
import { uploadImage } from '../services/api';
import './DetectionPage.css';

function DetectionPage() {
  const [activeTab, setActiveTab] = useState('image');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rtspUrl, setRtspUrl] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const videoInputRef = useRef(null);

  const handleFileSelect = async (file) => {
    setSelectedFile(file);
    setError(null);
    setResult(null);

    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Start detection
    await processImage(file);
  };

  const processImage = async (file) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await uploadImage(file);
      setResult(response);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
  };

  const handleVideoSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setVideoFile(file);
      setError(null);
    }
  };

  const handleVideoReset = () => {
    setVideoFile(null);
    if (videoInputRef.current) {
      videoInputRef.current.value = '';
    }
  };

  const handleRtspSubmit = (e) => {
    e.preventDefault();
    // RTSP detection would require backend support
    alert('RTSP detection feature coming soon!');
  };

  return (
    <div className="detection-page">
      <div className="page-header">
        <h1>Smoke & Fire Detection</h1>
        <p>Upload an image or provide a video stream to detect smoke and fire</p>
      </div>

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'image' ? 'active' : ''}`}
          onClick={() => setActiveTab('image')}
        >
          🖼️ Image
        </button>
        <button
          className={`tab ${activeTab === 'video' ? 'active' : ''}`}
          onClick={() => setActiveTab('video')}
        >
          🎬 Video
        </button>
        <button
          className={`tab ${activeTab === 'rtsp' ? 'active' : ''}`}
          onClick={() => setActiveTab('rtsp')}
        >
          📹 RTSP URL
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'image' && (
          <div className="image-tab">
            {!result ? (
              <>
                <ImageUpload onFileSelect={handleFileSelect} isLoading={isLoading} />
                {previewUrl && !isLoading && (
                  <div className="preview-container">
                    <p>Selected Image:</p>
                    <img src={previewUrl} alt="Preview" className="preview-image" />
                  </div>
                )}
              </>
            ) : (
              <ResultDisplay result={result} onReset={handleReset} />
            )}

            {error && (
              <div className="error-message">
                <span>⚠️</span> {error}
              </div>
            )}
          </div>
        )}

        {activeTab === 'video' && (
          <div className="video-tab">
            {!videoFile ? (
              <div className="video-upload-container">
                <div className="placeholder-content">
                  <div className="placeholder-icon">🎬</div>
                  <h3>Video Detection</h3>
                  <p>Upload a video file to detect smoke and fire in real-time</p>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleVideoSelect}
                    className="video-input"
                  />
                </div>
              </div>
            ) : (
              <div className="video-player-container">
                <VideoPlayer
                  videoFile={videoFile}
                  onComplete={() => console.log('Video processing complete')}
                  onError={(error) => setError(error.message)}
                />
                <button className="upload-new-video-btn" onClick={handleVideoReset}>
                  Upload New Video
                </button>
              </div>
            )}

            {error && (
              <div className="error-message">
                <span>⚠️</span> {error}
              </div>
            )}
          </div>
        )}

        {activeTab === 'rtsp' && (
          <div className="rtsp-tab">
            <div className="placeholder-content">
              <div className="placeholder-icon">📹</div>
              <h3>RTSP Stream Detection</h3>
              <p>Connect to an RTSP camera stream for real-time detection</p>
              <form onSubmit={handleRtspSubmit} className="rtsp-form">
                <input
                  type="text"
                  placeholder="rtsp://camera-address:554/stream"
                  value={rtspUrl}
                  onChange={(e) => setRtspUrl(e.target.value)}
                  className="rtsp-input"
                />
                <button type="submit" className="rtsp-btn">
                  Connect
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DetectionPage;
