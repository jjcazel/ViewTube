import React from "react";
import RightSidebarItem from "./right_sidebar_item";

class RightSidebar extends React.Component {
  state = { ids: [] };

  componentDidMount() {
    this.active = true;
    this.props.fetchVideos().then(({ videos }) => {
      if (this.active) this.setState({ ids: Object.keys(videos) });
    }).catch(() => {});
    this.props.fetchUsers().catch(() => {});
  }

  componentWillUnmount() {
    this.active = false;
  }

  render() {
    const videos = this.state.ids.map(id => this.props.videos.find(video => String(video.id) === id)).filter(Boolean);
    return (
      <ul>
        {videos.map(video => <li key={video.id}><RightSidebarItem video={video} user={this.props.users[video.creatorId]} /></li>)}
      </ul>
    );
  }
}

export default RightSidebar;
