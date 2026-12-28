import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";

/** URL backend: web → localhost; телефон → .env / хост Metro / эмулятор. */
function resolveApiUrl() {
  if (Platform.OS === "web") {
    return process.env.EXPO_PUBLIC_WEB_API_URL || "http://localhost:8000/";
  }
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  const debuggerHost =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoClient?.hostUri ??
    Constants.manifest?.debuggerHost;

  if (debuggerHost) {
    let host = String(debuggerHost).split(":")[0];
    // Metro иногда берёт Radmin VPN (26.x) — телефон в Wi-Fi до него не достучится
    if (/^26\./.test(host)) {
      host = process.env.REACT_NATIVE_PACKAGER_HOSTNAME || host;
    }
    if (host && !/^26\./.test(host)) {
      return `http://${host}:8000/`;
    }
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000/";
  }
  return "http://localhost:8000/";
}

export const API_URL = resolveApiUrl();

axios.defaults.timeout = 12000;

// helper: полный url
const apiUrl = (path) => {
  const base = API_URL.replace(/\/+$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
};

const isWeb = Platform.OS === "web";
const devLoginEmail = process.env.EXPO_PUBLIC_DEV_LOGIN_EMAIL;
const devLoginPassword = process.env.EXPO_PUBLIC_DEV_LOGIN_PASSWORD;

export const isDevLoginEnabled = Boolean(
  __DEV__ &&
    isWeb &&
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
    ["http://localhost:8000", "http://127.0.0.1:8000"].includes(API_URL.replace(/\/+$/, "")) &&
    devLoginEmail &&
    devLoginPassword
);
const devSession = new Map();

const getStoredValue = async (key) => {
  if (isDevLoginEnabled) return devSession.get(key) ?? null;
  if (isWeb && typeof window !== "undefined" && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return AsyncStorage.getItem(key);
};

const setStoredValue = async (key, value) => {
  if (isDevLoginEnabled) {
    devSession.set(key, value);
    return;
  }
  if (isWeb && typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(key, value);
    return;
  }
  await AsyncStorage.setItem(key, value);
};

const removeStoredValues = async (keys) => {
  if (isDevLoginEnabled) {
    keys.forEach((key) => devSession.delete(key));
    return;
  }
  if (isWeb && typeof window !== "undefined" && window.localStorage) {
    keys.forEach((k) => window.localStorage.removeItem(k));
    return;
  }
  await AsyncStorage.multiRemove(keys);
};

/** Единая точка чтения токена (web: localStorage, native: AsyncStorage). */
export const getAuthToken = () => getStoredValue("token");

/**
 * REQUEST interceptor — всегда подставляет актуальный access_token из AsyncStorage.
 * Это полезно для большинства запросов.
 */
axios.interceptors.request.use(async (config) => {
  const token = await getStoredValue("token");
  config.headers = { ...(config.headers || {}) };
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let refreshQueue = [];

const resolveQueue = (newToken) => {
  refreshQueue.forEach((cb) => cb(newToken));
  refreshQueue = [];
};

const rejectQueue = () => {
  refreshQueue.forEach((cb) => cb(null));
  refreshQueue = [];
};

/**
 * RESPONSE interceptor — auto refresh на 401 + повтор запроса.
 */
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest?._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    // если refresh уже идёт — ждём
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshQueue.push((token) => {
          if (!token) {
            reject(error);
            return;
          }
          originalRequest.headers = { ...(originalRequest.headers || {}), Authorization: `Bearer ${token}` };
          resolve(axios(originalRequest));
        });
      });
    }

    isRefreshing = true;

    try {
      const refreshToken = await getStoredValue("refresh_token");
      if (!refreshToken) {
        await logoutUser();
        return Promise.reject(error);
      }

      const resp = await axios.post(
        apiUrl("/auth/refresh"),
        { refresh_token: refreshToken },
        { headers: { "Content-Type": "application/json" } }
      );

      const newAccess = resp.data?.access_token;
      if (!newAccess) throw new Error("Refresh did not return access_token");

      await setStoredValue("token", newAccess);

      // обновляем дефолтный заголовок
      axios.defaults.headers.common.Authorization = `Bearer ${newAccess}`;

      // будим очередь
      resolveQueue(newAccess);

      // повторяем исходный запрос уже с новым токеном
      originalRequest.headers = { ...(originalRequest.headers || {}), Authorization: `Bearer ${newAccess}` };
      return axios(originalRequest);
    } catch (refreshError) {
      await logoutUser();
      rejectQueue();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

// -------- AUTH --------

export const registerUser = async (email, username, password) => {
  const response = await axios.post(apiUrl("/auth/register"), { email, password, username });
  return response.data;
};

export const loginUser = async (email, password) => {
  const response = await axios.post(
    apiUrl("/auth/token"),
    { email, password },
    { headers: { "Content-Type": "application/json" } }
  );

  const { access_token, refresh_token } = response.data;

  await setStoredValue("token", access_token);
  await setStoredValue("refresh_token", refresh_token || "");

  // всегда Bearer
  axios.defaults.headers.common.Authorization = `Bearer ${access_token}`;

  return response.data;
};

export const loginAsDevUser = () => loginUser(devLoginEmail, devLoginPassword);

export const logoutUser = async () => {
  await removeStoredValues(["token", "refresh_token"]);
  delete axios.defaults.headers.common.Authorization;
};

// -------- EVENTS --------

export const getEvents = async (params = {}) => {
  const {
    search = "",
    date_filter = "all",
    interest_ids = "",
    offset = 0,
    limit = 20,
    include_archived = false,
  } = params;
  const response = await axios.get(apiUrl("/events/"), {
    params: { search, date_filter, interest_ids: interest_ids || undefined, offset, limit, include_archived },
  });
  return response.data;
};

export const getRecommendedEvents = async ({ offset = 0, limit = 20 } = {}) => {
  const response = await axios.get(apiUrl("/events/recommended"), {
    params: { offset, limit },
  });
  return response.data; // ожидаем { events: [], total: number }
};

export const createEvent = async (eventData) => {
  let response;
  if (eventData instanceof FormData) {
    // Do not force Content-Type for FormData in web: browser must set boundary.
    response = await axios.post(apiUrl("/events/"), eventData);
  } else {
    response = await axios.post(apiUrl("/events/"), eventData);
  }
  return response.data;
};

export const updateEvent = async (eventId, payload) => {
  const { data } = await axios.put(apiUrl(`/events/${eventId}/`), payload);
  return data;
};

export const updateEventImage = async (eventId, imageData) => {
  const { data } = await axios.patch(apiUrl(`/events/${eventId}/image/`), imageData);
  return data;
};

// -------- USER --------

export const getProfile = async () => {
  const { data } = await axios.get(apiUrl("/users/me/"));
  return data;
};

export const getUserById = async (userId) => {
  const { data } = await axios.get(apiUrl(`/users/${userId}`));
  return data;
};

export const uploadAvatar = async (imageSource) => {
  const form = new FormData();
  if (typeof File !== "undefined" && imageSource instanceof File) {
    form.append("avatar", imageSource, imageSource.name);
  } else if (typeof imageSource === "string" && imageSource) {
    const filename = imageSource.split("/").pop() || `avatar_${Date.now()}.jpg`;
    form.append("avatar", { uri: imageSource, name: filename, type: "image/jpeg" });
  } else {
    throw new Error("Не выбран файл аватара");
  }
  const { data } = await axios.post(apiUrl("/users/me/avatar/"), form);
  return data;
};

export const getRespondedEvents = async () => {
  const { data } = await axios.get(apiUrl("/users/me/responded/"));
  return data;
};

/** id событий с заявкой на участие в статусе pending (как на карточке «Отправлено»). */
export const getPendingJoinEventIds = async () => {
  try {
    const { data } = await axios.get(apiUrl("/users/me/join-requests/pending"));
    return Array.isArray(data?.event_ids) ? data.event_ids : [];
  } catch {
    return [];
  }
};

export const respondToEvent = async (eventId) => {
  const { data } = await axios.post(apiUrl(`/events/${eventId}/respond/`), {});
  return data;
};

export const unrespondFromEvent = async (eventId) => {
  const { data } = await axios.delete(apiUrl(`/events/${eventId}/respond/`));
  return data;
};

// -------- FAVORITES --------

export const getFavorites = () => axios.get(apiUrl("/users/me/favorites/")).then((r) => r.data);
export const addFavorite = (id) => axios.post(apiUrl(`/events/${id}/favorite/`)).then((r) => r.data);
export const removeFavorite = (id) => axios.delete(apiUrl(`/events/${id}/favorite/`));

// -------- JOIN REQUESTS / NOTIFICATIONS --------

/**
 * ✅ ВАЖНО: здесь мы передаём token явно (страховка),
 * чтобы Authorization точно был в запросе.
 */
export const createJoinRequest = async (eventId, token) => {
  const res = await axios.post(
    apiUrl(`/events/${eventId}/join-requests`),
    {},
    {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }
  );
  return res.data;
};

/** Отозвать свою заявку в статусе pending (кнопка «Отправлено» → снова «Откликнуться»). */
export const withdrawJoinRequest = async (eventId, token) => {
  const res = await axios.delete(apiUrl(`/events/${eventId}/join-requests`), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return res.data;
};


export const getNotifications = async () => {
  const res = await axios.get(apiUrl("/notifications"));
  return res.data;
};

export const acceptJoinRequest = async (requestId) => {
  const { data } = await axios.post(apiUrl(`/join-requests/${requestId}/accept`));
  return data;
};

export const declineJoinRequest = async (requestId) => {
  const { data } = await axios.post(apiUrl(`/join-requests/${requestId}/decline`));
  return data;
};

export const getMyJoinRequests = async (direction = "incoming") => {
  const { data } = await axios.get(apiUrl("/join-requests"), { params: { direction } });
  return Array.isArray(data) ? data : [];
};

export const withdrawJoinRequestById = async (requestId) => {
  const { data } = await axios.delete(apiUrl(`/join-requests/${requestId}/withdraw`));
  return data;
};


export const getChats = async () => {
  try {
    const response = await axios.get(apiUrl("/chats"));
    return response.data;  // Возвращаем список чатов
  } catch (error) {
    console.error("Ошибка при загрузке чатов:", error);
    throw error;
  }
};

export const getChatMessages = async (chatId) => {
  const res = await axios.get(apiUrl(`/chats/${chatId}/messages`));
  return res.data;
};

export const sendMessageToChat = async (chatId, message) => {
  const res = await axios.post(apiUrl(`/chats/${chatId}/messages`), { text: message });
  return res.data;
};

export const getInterests = async () => {
  const { data } = await axios.get(apiUrl("/interests/"));
  // ожидаем: [{ id, name, description?, img_link? }, ...]
  return data;
};

// 2) получить интересы текущего пользователя
export const getMyInterests = async () => {
  const { data } = await axios.get(apiUrl("/users/me/interests/"));
  // ожидаем: { interests: [1,2,3] }
  return data?.interests || [];
};

// 3) сохранить интересы текущего пользователя
export const setMyInterests = async (interestIds) => {
  const { data } = await axios.put(apiUrl("/users/me/interests/"), {
    interests: interestIds,
  });
  // ожидаем: { interests: [1,2,3] }
  return data;
};


// ✅ зафиксировать просмотр события (для рекомендаций)
export const markEventViewed = async (eventId) => {
  // interceptor сам подставит Authorization: Bearer ...
  const res = await axios.post(apiUrl(`/events/${eventId}/view`), {});
  return res.status; // ожидаем 204
};

// (опционально) получить событие по id (если хочешь обновлять детали)
export const getEventById = async (eventId) => {
  const { data } = await axios.get(apiUrl(`/events/${eventId}/`));
  return data;
};

export const getMyArchivedEventIds = async () => {
  const { data } = await axios.get(apiUrl("/events/archived/me-ids"));
  return Array.isArray(data?.event_ids) ? data.event_ids : [];
};

export const getMyArchivedEvents = async ({ offset = 0, limit = 50 } = {}) => {
  const { data } = await axios.get(apiUrl("/events/archived/me"), {
    params: { offset, limit },
  });
  return data;
};

export const archiveMyEvent = async (eventId) => {
  const { data } = await axios.post(apiUrl(`/events/${eventId}/archive`));
  return data;
};

export const unarchiveMyEvent = async (eventId) => {
  const { data } = await axios.delete(apiUrl(`/events/${eventId}/archive`));
  return data;
};
