from fastapi import APIRouter, Query, HTTPException
import httpx

router = APIRouter(prefix="/geocode", tags=["Geocode"])

UA = "nir-app/1.0 (contact: local-dev)"

@router.get("/search")
async def geocode_search(q: str = Query(..., min_length=3)):
    q = q.strip()
    if len(q) < 3:
        return {"results": []}

    # 1) пробуем Nominatim (полные адреса)
    nominatim_url = "https://nominatim.openstreetmap.org/search"
    nominatim_params = {
        "q": q,
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": 6,
    }
    nominatim_headers = {
        "User-Agent": UA,
        "Accept": "application/json",
        "Accept-Language": "ru",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            r = await client.get(nominatim_url, params=nominatim_params, headers=nominatim_headers)

        if r.status_code == 200:
            data = r.json()
            results = []
            for it in data:
                label = it.get("display_name")
                lat = it.get("lat")
                lon = it.get("lon")
                if label and lat and lon:
                    results.append({"label": label, "lat": str(lat), "lon": str(lon)})
            return {"results": results}

        # Если Nominatim ругается — идём в fallback
        # (часто 403/429)
        nominatim_err = f"Nominatim status {r.status_code}: {r.text[:200]}"

    except Exception as e:
        nominatim_err = f"Nominatim request error: {type(e).__name__}: {str(e)}"

    # 2) fallback: Photon (Komoot). Иногда даёт меньше “домов”, но часто работает стабильно.
    photon_url = "https://photon.komoot.io/api"
    photon_params = {
        "q": q,
        "limit": 6,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            r2 = await client.get(photon_url, params=photon_params, headers={"User-Agent": UA, "Accept": "application/json"})

        if r2.status_code != 200:
            raise HTTPException(status_code=502, detail=f"{nominatim_err}; Photon status {r2.status_code}: {r2.text[:200]}")

        data2 = r2.json()
        feats = data2.get("features") or []
        results = []
        for f in feats:
            props = f.get("properties") or {}
            geom = f.get("geometry") or {}
            coords = (geom.get("coordinates") or [])
            if len(coords) != 2:
                continue
            lon, lat = coords[0], coords[1]
            label = (
                props.get("name")
                or props.get("street")
                or props.get("city")
                or props.get("country")
                or q
            )
            results.append({"label": str(label), "lat": str(lat), "lon": str(lon)})

        return {"results": results}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"{nominatim_err}; Photon request error: {type(e).__name__}: {str(e)}",
        )
