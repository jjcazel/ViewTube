import React from "react";
import GreetingContainer from "./greeting/greeting_container";
import {
  VideoIndexContainer,
  VideoSearchIndexContainer,
} from "./video_index/video_index_container";
import SignupFormContainer from "./Session/signup_form_container";
import { Route, Routes } from "react-router";
import EmailForm from "./email/email_form";
import PasswordForm from "./password/password_form";
import { AuthRoute, withRouter } from "../util/route_util";
import VideoShowContainer from "./video_show/video_show_container";
import VideoUploadForm from "./video_upload/video_upload_container";

const SignupForm = withRouter(SignupFormContainer);
const VideoShow = withRouter(VideoShowContainer);

const App = () => (
  <div>
    <Routes>
      <Route path="/" element={<><GreetingContainer /><VideoIndexContainer /></>} />
      <Route path="/search" element={<><GreetingContainer /><VideoSearchIndexContainer /></>} />
      <Route path="/signup" element={<SignupForm />} />
      <Route path="/videos/:videoId" element={<VideoShow />} />
      <Route path="/signin" element={<AuthRoute component={EmailForm} />} />
      <Route path="/login" element={<AuthRoute component={PasswordForm} />} />
      <Route path="/upload" element={<VideoUploadForm />} />
    </Routes>
  </div>
);

export default App;
