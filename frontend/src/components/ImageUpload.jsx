import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import './ImageUpload.css';

function ImageUpload({ onFileSelect, isLoading }) {
  const onDrop = useCallback(
    (acceptedFiles) => {
      if (acceptedFiles && acceptedFiles.length > 0) {
        onFileSelect(acceptedFiles[0]);
      }
    },
    [onFileSelect]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png'],
    },
    maxFiles: 1,
    disabled: isLoading,
  });

  return (
    <div
      {...getRootProps()}
      className={`image-upload ${isDragActive ? 'drag-active' : ''} ${isLoading ? 'disabled' : ''}`}
    >
      <input {...getInputProps()} />
      {isLoading ? (
        <div className="upload-loading">
          <div className="spinner"></div>
          <p>Processing image...</p>
        </div>
      ) : isDragActive ? (
        <div className="upload-content">
          <div className="upload-icon">📥</div>
          <p>Drop the image here...</p>
        </div>
      ) : (
        <div className="upload-content">
          <div className="upload-icon">🖼️</div>
          <p>Drag & drop an image here, or click to select</p>
          <p className="upload-hint">Supports JPEG, PNG</p>
        </div>
      )}
    </div>
  );
}

export default ImageUpload;
