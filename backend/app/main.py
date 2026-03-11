import os
import uuid
import base64
import tempfile
from pathlib import Path
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
import json

from .detector import get_detector
from .schemas import DetectionResponse, Detection

app = FastAPI(title="Smoke & Fire Detection API", version="1.0.0")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Get the backend directory path
BACKEND_DIR = Path(__file__).parent.parent

# Create results directory
RESULTS_DIR = BACKEND_DIR / "results"
RESULTS_DIR.mkdir(exist_ok=True)

# Mount static files for result images
app.mount("/results", StaticFiles(directory=str(RESULTS_DIR)), name="results")


@app.get("/")
async def root():
    return {"message": "Smoke & Fire Detection API", "status": "running"}


@app.post("/api/detect/image", response_model=DetectionResponse)
async def detect_image(file: UploadFile = File(...)):
    """
    Detect smoke and fire in an uploaded image.

    Args:
        file: Image file (JPEG, PNG, etc.)

    Returns:
        JSON with detections and annotated image
    """
    try:
        # Validate file type
        if file.content_type not in ["image/jpeg", "image/png", "image/jpg"]:
            raise HTTPException(status_code=400, detail="Invalid file type. Only JPEG and PNG are supported.")

        # Read file content
        contents = await file.read()

        # Get detector instance
        detector = get_detector()

        # Perform detection
        result = detector.detect_image(contents)

        # Generate unique filename for result
        result_filename = f"{uuid.uuid4()}.jpg"
        result_path = RESULTS_DIR / result_filename

        # Save result image
        image_data = base64.b64decode(result["image_with_boxes"])
        with open(result_path, "wb") as f:
            f.write(image_data)

        # Format detections
        detections = [
            Detection(
                class_name=d["class_name"],
                confidence=d["confidence"],
                bbox=d["bbox"]
            )
            for d in result["detections"]
        ]

        return DetectionResponse(
            success=True,
            detections=detections,
            image_url=f"/results/{result_filename}"
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/detect/video")
async def detect_video(file: UploadFile = File(...)):
    """
    Detect smoke and fire in an uploaded video.

    Args:
        file: Video file (MP4, AVI, etc.)

    Returns:
        Streaming response with frame-by-frame detections
    """
    try:
        # Validate file type
        allowed_types = ["video/mp4", "video/avi", "video/x-msvideo", "video/quicktime"]
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type: {file.content_type}. Supported: MP4, AVI, MOV"
            )

        # Save uploaded video to temp file
        contents = await file.read()
        suffix = os.path.splitext(file.filename)[1] or ".mp4"

        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(contents)
            tmp_path = tmp.name

        try:
            # Get detector instance
            detector = get_detector()

            # Get video info first
            video_info = detector.get_video_info(tmp_path)

            # Process video frames
            def generate_frames():
                for frame_data in detector.detect_video(tmp_path, skip_frames=5):
                    # Convert to SSE format
                    yield f"data: {json.dumps(frame_data)}\n\n"

            # Return streaming response
            return StreamingResponse(
                generate_frames(),
                media_type="text/event-stream",
                headers={
                    "Cache-Control": "no-cache",
                    "Connection": "keep-alive",
                }
            )
        finally:
            # Clean up temp file
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/detect/frame")
async def detect_frame(request: dict):
    """
    Detect smoke and fire in a base64 encoded frame.

    Args:
        request: JSON with base64 encoded image

    Returns:
        JSON with detections
    """
    try:
        if "image" not in request:
            raise HTTPException(status_code=400, detail="Missing 'image' field")

        # Decode base64 image
        image_data = base64.b64decode(request["image"])

        # Get detector instance
        detector = get_detector()

        # Perform detection
        result = detector.detect_image(image_data)

        return {
            "success": True,
            "detections": result["detections"]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/results/{filename}")
async def get_result_image(filename: str):
    """Serve result images."""
    from fastapi.responses import FileResponse
    result_path = RESULTS_DIR / filename
    if not result_path.exists():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(result_path)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
