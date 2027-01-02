import React from "react";
import GreetingContainer from "./greeting/greeting_container";
import {
  VideoIndexContainer,
  VideoSearchIndexContainer,
} from "./video_index/video_index_container";
import SignupFormContainer from "./Session/signup_form_container";
import { Link, Navigate, Route, Routes, useLocation } from "react-router";
import EmailForm from "./email/email_form";
import PasswordForm from "./password/password_form";
import { AuthRoute, ProtectedRoute, withRouter } from "../util/route_util";
import VideoShowContainer from "./video_show/video_show_container";
import VideoUploadForm from "./video_upload/video_upload_container";
import { AppearanceProvider, ThemeToggle } from "./appearance";

const SignupForm = withRouter(SignupFormContainer);
const VideoShow = withRouter(VideoShowContainer);

function AccountPage({ children }) {
  return <div className="account-page">
    <div className="account-page-nav"><Link to="/" className="back-link">← ViewTube</Link><ThemeToggle /></div>
    {children}
  </div>;
}

function AppRoutes() {
  const location = useLocation();
  const isUpload = location.pathname === "/upload" && !window.viewtubeReadOnlyDemo;
  // Keep the originating screen mounted behind the dialog. A directly opened
  // upload URL uses the home screen as its background and return destination.
  const background = isUpload ? location.state?.background || "/" : location;

  return (
    <div className={(window.viewtubeReadOnlyDemo || window.viewtubeRestrictedDemo) ? "demo-layout" : ""}>
      <Routes location={background}>
        <Route path="/" element={<><GreetingContainer /><VideoIndexContainer /></>} />
        <Route path="/search" element={<><GreetingContainer /><VideoSearchIndexContainer /></>} />
        <Route path="/signup" element={(window.viewtubeReadOnlyDemo || window.viewtubeRestrictedDemo) ? <Navigate to="/" replace /> : <AccountPage><AuthRoute component={SignupForm} /></AccountPage>} />
        <Route path="/videos/:videoId" element={<VideoShow />} />
        <Route path="/signin" element={window.viewtubeReadOnlyDemo ? <Navigate to="/" replace /> : <AccountPage><AuthRoute component={EmailForm} /></AccountPage>} />
        <Route path="/login" element={window.viewtubeReadOnlyDemo ? <Navigate to="/" replace /> : <AccountPage><AuthRoute component={PasswordForm} /></AccountPage>} />
        <Route path="/upload" element={<Navigate to="/" replace />} />
        <Route path="*" element={<><GreetingContainer /><main className="route-status"><h1>Page not found</h1><Link to="/">Back to ViewTube</Link></main></>} />
      </Routes>
      {isUpload && <Routes><Route path="/upload" element={<ProtectedRoute component={VideoUploadForm} />} /></Routes>}
    </div>
  );
}

const App = () => <AppearanceProvider><AppRoutes /></AppearanceProvider>;
export default App;
