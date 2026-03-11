import BoundingBoxOverlay from './BoundingBoxOverlay';
import './ResultDisplay.css';

function ResultDisplay({ result, onReset }) {
  if (!result) return null;

  const { detections, image_url } = result;

  return (
    <div className="result-display">
      <div className="result-header">
        <h3>Detection Results</h3>
        <button className="reset-btn" onClick={onReset}>
          Try Another Image
        </button>
      </div>

      <div className="result-content">
        <div className="image-container">
          {image_url && <BoundingBoxOverlay imageUrl={image_url} detections={detections} />}
        </div>

        <div className="detections-panel">
          <h4>Detections ({detections.length})</h4>
          {detections.length === 0 ? (
            <p className="no-detections">No smoke or fire detected</p>
          ) : (
            <ul className="detections-list">
              {detections.map((det, index) => (
                <li key={index} className={`detection-item ${det.class_name.toLowerCase()}`}>
                  <span className="detection-icon">
                    {det.class_name.toLowerCase() === 'fire' ? '🔥' : '💨'}
                  </span>
                  <div className="detection-info">
                    <span className="detection-class">{det.class_name}</span>
                    <span className="detection-confidence">
                      Confidence: {(det.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default ResultDisplay;
