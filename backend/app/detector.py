import io
import base64
import os
from pathlib import Path
import numpy as np
from PIL import Image
from ultralytics import YOLO
import cv2
from typing import Generator, Optional


# Get the backend directory path
BACKEND_DIR = Path(__file__).parent.parent


class Detector:
    def __init__(self, model_path: str):
        """Initialize the YOLO model."""
        # Convert relative path to absolute if needed
        if not os.path.isabs(model_path):
            model_path = str(BACKEND_DIR / model_path)
        self.model = YOLO(model_path)
        self.confidence_threshold = 0.35

    def detect_image(self, image_bytes: bytes) -> dict:
        """
        Perform detection on an image.

        Args:
            image_bytes: Raw image bytes

        Returns:
            Dictionary containing detections and base64 annotated image
        """
        # Load image from bytes
        image = Image.open(io.BytesIO(image_bytes))
        original_image = np.array(image)

        # Convert to BGR for OpenCV
        if len(original_image.shape) == 3:
            if original_image.shape[2] == 4:  # RGBA
                image_bgr = cv2.cvtColor(original_image, cv2.COLOR_RGBA2BGR)
            else:  # RGB
                image_bgr = cv2.cvtColor(original_image, cv2.COLOR_RGB2BGR)
        else:
            image_bgr = cv2.cvtColor(original_image, cv2.COLOR_GRAY2BGR)

        # Run YOLO inference
        results = self.model(image_bgr, conf=self.confidence_threshold)

        detections = []
        annotated_image = image_bgr.copy()

        if len(results) > 0:
            result = results[0]
            boxes = result.boxes

            for box in boxes:
                # Get bounding box coordinates
                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy().astype(int)
                confidence = float(box.conf[0])
                class_id = int(box.cls[0])

                # Get class name
                class_name = self.model.names[class_id]

                # Create detection object
                detection = {
                    "class_name": class_name,
                    "confidence": round(confidence, 2),
                    "bbox": {
                        "x1": int(x1),
                        "y1": int(y1),
                        "x2": int(x2),
                        "y2": int(y2)
                    }
                }
                detections.append(detection)

                # Draw bounding box on image
                # Different colors for Fire and Smoke
                if class_name.lower() == "fire":
                    color = (0, 0, 255)  # Red for Fire
                elif class_name.lower() == "smoke":
                    color = (128, 128, 128)  # Gray for Smoke
                else:
                    color = (0, 255, 0)  # Green for other

                # Draw rectangle
                cv2.rectangle(annotated_image, (x1, y1), (x2, y2), color, 2)

                # Draw label
                label = f"{class_name}: {confidence:.2f}"
                label_size, _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
                cv2.rectangle(annotated_image, (x1, y1 - label_size[1] - 10), (x1 + label_size[0], y1), color, -1)
                cv2.putText(annotated_image, label, (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)

        # Convert annotated image to base64
        _, buffer = cv2.imencode('.jpg', annotated_image)
        image_base64 = base64.b64encode(buffer).decode('utf-8')

        return {
            "detections": detections,
            "image_with_boxes": image_base64
        }

    def detect_video(self, video_path: str, skip_frames: int = 5) -> Generator[dict, None, None]:
        """
        Detect smoke and fire in a video file.

        Args:
            video_path: Path to video file
            skip_frames: Number of frames to skip between detections (for performance)

        Yields:
            Dictionary containing frame detections
        """
        cap = cv2.VideoCapture(video_path)

        if not cap.isOpened():
            raise ValueError(f"Could not open video file: {video_path}")

        frame_count = 0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # Skip frames for performance
            if frame_count % skip_frames != 0:
                frame_count += 1
                continue

            # Run YOLO inference on frame
            results = self.model(frame, conf=self.confidence_threshold)

            detections = []
            annotated_frame = frame.copy()

            if len(results) > 0:
                result = results[0]
                boxes = result.boxes

                for box in boxes:
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy().astype(int)
                    confidence = float(box.conf[0])
                    class_id = int(box.cls[0])
                    class_name = self.model.names[class_id]

                    detection = {
                        "class_name": class_name,
                        "confidence": round(confidence, 2),
                        "bbox": {
                            "x1": int(x1),
                            "y1": int(y1),
                            "x2": int(x2),
                            "y2": int(y2)
                        }
                    }
                    detections.append(detection)

                    # Draw bounding box
                    if class_name.lower() == "fire":
                        color = (0, 0, 255)
                    elif class_name.lower() == "smoke":
                        color = (128, 128, 128)
                    else:
                        color = (0, 255, 0)

                    cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), color, 2)

                    label = f"{class_name}: {confidence:.2f}"
                    label_size, _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
                    cv2.rectangle(annotated_frame, (x1, y1 - label_size[1] - 10), (x1 + label_size[0], y1), color, -1)
                    cv2.putText(annotated_frame, label, (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)

            # Convert frame to base64
            _, buffer = cv2.imencode('.jpg', annotated_frame)
            frame_base64 = base64.b64encode(buffer).decode('utf-8')

            yield {
                "frame": frame_count,
                "total_frames": total_frames,
                "detections": detections,
                "frame_image": frame_base64
            }

            frame_count += 1

        cap.release()

    def get_video_info(self, video_path: str) -> dict:
        """Get video information."""
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Could not open video file: {video_path}")

        info = {
            "fps": cap.get(cv2.CAP_PROP_FPS),
            "frame_count": int(cap.get(cv2.CAP_PROP_FRAME_COUNT)),
            "width": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
            "height": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        }
        cap.release()
        return info


# Global detector instance
_detector = None


def get_detector() -> Detector:
    """Get or create the global detector instance."""
    global _detector
    if _detector is None:
        model_path = "models/best_nano_111.pt"
        _detector = Detector(model_path)
    return _detector
