const STUDYMATE_FRONTEND_SEGMENT = "/frontend/";
const frontendSegmentIndex = window.location.pathname.indexOf(STUDYMATE_FRONTEND_SEGMENT);
const appBasePath =
  frontendSegmentIndex >= 0
    ? window.location.pathname.slice(0, frontendSegmentIndex)
    : "";

const API_BASE = `${appBasePath}/backend/api`;
const GOOGLE_CLIENT_ID =
  "339019635529-qmlkl9v61231esk1k4pdpf0mg6deqhue.apps.googleusercontent.com";