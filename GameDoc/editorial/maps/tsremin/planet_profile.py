"""Shared authorial inputs for calculations on Tsremin."""

import json
from pathlib import Path

CATALOGUE = json.loads((Path(__file__).resolve().parents[1] / 'planet_profiles.json').read_text(encoding='utf-8'))
PROFILE = CATALOGUE['planets']['tsremin']
RADIUS_KM = CATALOGUE['earthRadiusKm'] * PROFILE['radiusEarth']
