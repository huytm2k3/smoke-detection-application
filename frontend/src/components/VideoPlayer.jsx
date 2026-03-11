import { useState, useRef, useEffect, useCallback } from 'react';
import './VideoPlayer.css';

function VideoPlayer({ videoFile, onComplete, onError }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [detections, setDetections] = useState([]);
  const [videoUrl, setVideoUrl] = useState(null);
  const [progress, setProgress] = useState(0);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const isProcessingRef = useRef(false);

  // Setup video URL when file changes
  useEffect(() => {
    if (videoFile) {
      const url = URL.createObjectURL(videoFile);
      setVideoUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setVideoUrl(null);
  }, [videoFile]);

  // Draw bounding boxes on canvas
  const drawDetections = useCallback((ctx, dets, canvasWidth, canvasHeight) => {
    if (!dets || dets.length === 0) return;

    dets.forEach((det) => {
      const { bbox, class_name, confidence } = det;
      const color = class_name?.toLowerCase() === 'fire' ? '#ff0000' : '#808080';

      // Get original bbox coordinates
      const x1 = bbox?.x1 || 0;
      const y1 = bbox?.y1 || 0;
      const x2 = bbox?.x2 || canvasWidth;
      const y2 = bbox?.y2 || canvasHeight;

      // Draw rectangle
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

      // Draw label
      const label = `${class_name}: ${((confidence || 0) * 100).toFixed(1)}%`;
      ctx.font = 'bold 16px Arial';
      const textWidth = ctx.measureText(label).width;

      ctx.fillStyle = color;
      ctx.fillRect(x1, y1 - 25, textWidth + 10, 25);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x1 + 5, y1 - 7);
    });
  }, []);

  // Process single frame
  const processFrame = useCallback(async (ctx, video, canvas) => {
    if (!isProcessingRef.current) return;

    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;

    if (!videoWidth || !videoHeight) return;

    // Set canvas size to match video
    canvas.width = videoWidth;
    canvas.height = videoHeight;

    // Draw video frame
    ctx.drawImage(video, 0, 0, videoWidth, videoHeight);

    // Capture frame as base64
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1];

    try {
      const response = await fetch('http://localhost:8000/api/detect/frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64 }),
      });

      if (!response.ok) {
        throw new Error('Detection failed');
      }

      const result = await response.json();
      console.log('Detection result:', result);

      if (result.detections && result.detections.length > 0) {
        setDetections(result.detections);
        // Redraw frame then draw boxes
        ctx.drawImage(video, 0, 0, videoWidth, videoHeight);
        drawDetections(ctx, result.detections, videoWidth, videoHeight);
      } else {
        setDetections([]);
      }
    } catch (error) {
      console.error('Frame error:', error);
    }
  }, [drawDetections]);

  // Main processing loop
  const processVideo = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    const duration = video.duration;
    const fps = 10; // Process 10 frames per second
    const skipFrames = Math.round(video.fastSeek ? 1 : 1);

    setTotalFrames(Math.floor(duration * fps));
    setCurrentFrame(0);
    isProcessingRef.current = true;

    video.currentTime = 0;

    const processLoop = async () => {
      if (!isProcessingRef.current || video.ended || video.paused) {
        setIsProcessing(false);
        if (onComplete) onComplete();
        return;
      }

      const frameNum = Math.floor(video.currentTime * fps);
      setCurrentFrame(frameNum);
      setProgress(Math.min((frameNum / (duration * fps)) * 100, 100));

      await processFrame(ctx, video, canvas);

      // Move to next frame
      video.currentTime += 1 / fps;

      if (isProcessingRef.current && !video.ended) {
        animationRef.current = setTimeout(() => {
          requestAnimationFrame(processLoop);
        }, 100);
      }
    };

    await processLoop();
  }, [processFrame, onComplete]);

  const handleStart = () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    setIsProcessing(true);
    isProcessingRef.current = true;
    setDetections([]);
    setCurrentFrame(0);

    video.play().then(() => {
      processVideo();
    }).catch(err => {
      console.error('Play error:', err);
      setIsProcessing(false);
      if (onError) onError(err.message);
    });
  };

  const handleStop = () => {
    isProcessingRef.current = false;
    setIsProcessing(false);

    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }

    if (animationRef.current) {
      clearTimeout(animationRef.current);
    }

    setCurrentFrame(0);
    setProgress(0);
    setDetections([]);
  };

  // Cleanup
  useEffect(() => {
    return () => {
      isProcessingRef.current = false;
      if (animationRef.current) {
        clearTimeout(animationRef.current);
      }
    };
  }, []);

  return (
    <div className="video-player">
      <div className="video-container">
        {videoUrl ? (
          <>
            <video
              ref={videoRef}
              src={videoUrl}
              className="video-element"
              onLoadedMetadata={(e) => {
                const video = e.target;
                setTotalFrames(Math.floor(video.duration * 10));
              }}
              onEnded={handleStop}
              onPause={handleStop}
              playsInline
            />
            <canvas ref={canvasRef} className="video-canvas" />
          </>
        ) : (
          <div className="no-video">
            <span>🎬</span>
            <p>Select a video to begin</p>
          </div>
        )}
      </div>

      <div className="video-controls">
        {!isProcessing ? (
          <button
            className="control-btn start-btn"
            onClick={handleStart}
            disabled={!videoUrl}
          >
            ▶️ Start Detection
          </button>
        ) : (
          <button className="control-btn stop-btn" onClick={handleStop}>
            ⏹️ Stop
          </button>
        )}

        <span className="frame-info">
          Frame: {currentFrame} / {totalFrames}
        </span>
      </div>

      {progress > 0 && (
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      )}

      {detections.length > 0 && (
        <div className="detections-panel">
          <h4>Detections ({detections.length})</h4>
          <ul className="detections-list">
            {detections.map((det, idx) => (
              <li key={idx} className={`detection-item ${det.class_name?.toLowerCase()}`}>
                <span className="detection-icon">
                  {det.class_name?.toLowerCase() === 'fire' ? '🔥' : '💨'}
                </span>
                <div className="detection-info">
                  <span className="detection-class">{det.class_name}</span>
                  <span className="detection-confidence">
                    {((det.confidence || 0) * 100).toFixed(1)}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;
