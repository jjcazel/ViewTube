import React from "react";
import { Link } from "react-router";
import LastSeen from "./react_time_ago";

const VideoIndexItem = (props) => {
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
    <Link to={`/videos/${video.id}`} className={`index-item ${props.featured ? "featured-card" : ""}`}>
      <video width="315" height="175" className="thumbnail-2" preload="metadata">
        <source src={video.videoUrl} />
        Your browser does not support the video tag.
      </video>
      <div className="thumb-container">
        <div className="comment-input-icon-thumb">
          <i className="fas fa-user-circle"></i>
        </div>
        <section className="thumb-info">
          <h2 className="thumb-title-2">{video.title}</h2>
          <div className="username">{username}</div>
          <div className="date-index-views-cont">
            <div className="date-index">{<LastSeen video={video} />}</div>
            <div className="views">{video.views} {video.views === 1 ? "view" : "views"}</div>
          </div>
          {props.featured && <p className="featured-description">{video.description}</p>}
        </section>
      </div>
    </Link>
  );
};

export default VideoIndexItem;
