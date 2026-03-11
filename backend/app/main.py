import os
import uuid
import base64
from pathlib import Path
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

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
