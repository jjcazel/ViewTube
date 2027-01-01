import React from "react";
import LastSeen from "../video_index/react_time_ago";
import { Link } from "react-router";

const RightSidebarItem = (props) => {
  const video = props.video;
  const user = props.user;

  let username;
  if (user) {
    username = (
      <h2>
        {user.first_name} {user.last_name}
      </h2>
    );
  }

  return (
    <Link to={`/videos/${video.id}`} className="rightsidebar-item">
      <video className="thumbnail" preload="metadata">
        <source src={video.videoUrl} />
        Your browser does not support the video tag.
      </video>

      <section className="thumb-info-right">
        <h1 className="thumb-title">{video.title}</h1>

        <div className="username">{username}</div>
        <div className="views-right">{video.views} views</div>
      </section>
    </Link>
  );
};

export default RightSidebarItem;
