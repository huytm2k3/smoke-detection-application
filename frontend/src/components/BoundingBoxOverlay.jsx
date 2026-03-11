import { useEffect, useRef } from 'react';
import './BoundingBoxOverlay.css';

function BoundingBoxOverlay({ imageUrl, detections, originalImage }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!imageUrl || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Set canvas dimensions to match image
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw the base image
      ctx.drawImage(img, 0, 0);

      // Draw bounding boxes if detections exist
      if (detections && detections.length > 0) {
        detections.forEach((detection) => {
          const { bbox, class_name, confidence } = detection;

          // Determine color based on class
          const color = class_name.toLowerCase() === 'fire' ? '#ff0000' : '#808080';

          // Draw rectangle
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.strokeRect(bbox.x1, bbox.y1, bbox.x2 - bbox.x1, bbox.y2 - bbox.y1);

          // Draw label background
          const label = `${class_name}: ${(confidence * 100).toFixed(1)}%`;
          ctx.font = 'bold 16px Arial';
          const textWidth = ctx.measureText(label).width;

          ctx.fillStyle = color;
          ctx.fillRect(bbox.x1, bbox.y1 - 25, textWidth + 10, 25);

          // Draw label text
          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, bbox.x1 + 5, bbox.y1 - 7);
        });
      }
    };

    // Handle both full URLs and relative paths
    if (imageUrl.startsWith('http')) {
      img.src = imageUrl;
    } else {
      img.src = `http://localhost:8000${imageUrl}`;
    }
  }, [imageUrl, detections]);

  return (
    <div className="bounding-box-overlay">
      <canvas ref={canvasRef} />
    </div>
  );
}

export default BoundingBoxOverlay;
