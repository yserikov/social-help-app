# app/utils/geocoding.py
import requests
import time
from typing import Optional


def get_address_from_coordinates(coordinates: str) -> Optional[str]:
    """
    Преобразует координаты в адрес через Nominatim API
    coordinates: строка формата "55.7558,37.6173" (latitude,longitude)
    """
    try:
        # Разделяем координаты
        parts = coordinates.split(',')
        if len(parts) != 2:
            return None

        lat = parts[0].strip()
        lon = parts[1].strip()

        # Nominatim API
        url = "https://nominatim.openstreetmap.org/reverse"
        params = {
            'format': 'json',
            'lat': lat,
            'lon': lon,
            'accept-language': 'ru',  # Русский язык
            'zoom': 18  # Уровень детализации (18 = уровень здания)
        }
        headers = {
            'User-Agent': 'EventsApp/1.0'  # Обязательно! Nominatim требует User-Agent
        }

        response = requests.get(url, params=params, headers=headers, timeout=5)
        response.raise_for_status()
        data = response.json()

        # Формируем читаемый адрес
        if 'address' in data:
            addr = data['address']
            parts = []

            # Улица и номер дома
            road = addr.get('road') or addr.get('pedestrian') or addr.get('footway')
            if road:
                if 'house_number' in addr:
                    parts.append(f"{road}, {addr['house_number']}")
                else:
                    parts.append(road)

            # Город
            city = (addr.get('city') or addr.get('town') or
                    addr.get('village') or addr.get('municipality'))
            if city:
                parts.append(city)

            # Если удалось собрать адрес
            if parts:
                return ', '.join(parts)

            # Иначе возвращаем полный display_name
            return data.get('display_name', None)

        return data.get('display_name', None)

    except requests.exceptions.RequestException as e:
        print(f"Ошибка запроса геокодирования: {e}")
        return None
    except Exception as e:
        print(f"Ошибка геокодирования: {e}")
        return None


def geocode_with_delay(coordinates: str) -> Optional[str]:
    """
    Геокодирование с задержкой (Nominatim ограничивает 1 запрос/сек)
    """
    time.sleep(1)  # Задержка 1 секунда
    return get_address_from_coordinates(coordinates)