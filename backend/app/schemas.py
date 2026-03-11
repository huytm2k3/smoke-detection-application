from pydantic import BaseModel
from typing import List, Optional


class Bbox(BaseModel):
    x1: int
    y1: int
    x2: int
    y2: int


class Detection(BaseModel):
    class_name: str
    confidence: float
    bbox: Bbox


class DetectionResponse(BaseModel):
    success: bool
    detections: List[Detection]
    image_url: Optional[str] = None
