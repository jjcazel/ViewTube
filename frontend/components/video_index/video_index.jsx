import React from "react";
import VideoIndexItem from "./video_index_item";
import SidebarContainer from "../Sidebar/sidebar_container";

class VideoIndex extends React.Component {
  state = { status: "loading", ids: [] };

  componentDidMount() {
    this.active = true;
    this.props.fetchVideos().then(({ videos }) => {
      if (this.active) this.setState({ status: "ready", ids: Object.keys(videos) });
    }).catch(() => {
      if (this.active) this.setState({ status: "error" });
    });
    this.props.fetchUsers().catch(() => {});
  }

  componentWillUnmount() {
    this.active = false;
  }

  render() {
    const { status, ids } = this.state;
    const videos = ids.map(id => this.props.videos.find(video => String(video.id) === id)).filter(Boolean);
    const title = this.props.currentUser ? "Recommended" : "Trending";
    return (
      <div className="video-index-splash">
        <div className="outer-container">
          <SidebarContainer />
          <section className="row-wrapper">
            <h1 className="title-splash">{title}</h1>
            <div className="inner-container">
              {status === "loading" && <p role="status" className="video-list-status">Loading videos…</p>}
              {status === "error" && <p role="alert" className="video-list-status">Could not load videos. Please refresh and try again.</p>}
              {status === "ready" && videos.length === 0 && <p className="video-list-status">No videos yet.</p>}
              {status === "ready" && videos.map(video => <VideoIndexItem key={video.id} video={video} user={this.props.users[video.creatorId]} />)}
            </div>
          </section>
        </div>
      </div>
    );
  }
}

export default VideoIndex;
