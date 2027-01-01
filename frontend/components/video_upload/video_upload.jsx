import React from "react";
import GreetingContainer from "../greeting/greeting_container";
import { withRouter } from "../../util/route_util";
import SidebarContainer from "../Sidebar/sidebar_container";

class VideoUpload extends React.Component {
  state = { video: null, title: "", description: "", loading: false, errors: [] };
  fileInput = React.createRef();

  cancelUpload = () => {
    if (this.fileInput.current) this.fileInput.current.value = "";
    this.setState({ video: null, title: "", description: "", errors: [] });
  };

  handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      e.target.value = "";
      this.setState({ video: null, errors: ["Please choose a video file."] });
      return;
    }
    this.setState({ video: file, title: file.name, errors: [] });
  };

  submit = (e) => {
    e.preventDefault();
    if (this.state.loading) return;
    const { video, title, description } = this.state;
    if (!video || !title.trim() || !description.trim()) {
      this.setState({ errors: ["Choose a video and enter its title and description."] });
      return;
    }
    this.setState({ loading: true, errors: [] });
    const data = new FormData();
    data.append("title", title.trim());
    data.append("description", description.trim());
    data.append("video", video);
    this.props.createVideo(data).then((action) => {
      const id = Object.keys(action.video)[0];
      if (!id) throw new Error("Missing upload response");
      this.props.history.push(`/videos/${id}`);
    }).catch(error => {
      const messages = error.responseJSON;
      this.setState({ loading: false, errors: Array.isArray(messages) ? messages.filter(message => typeof message === "string") : ["Upload failed. Please try again."] });
    });
  };

  render() {
    const { loading, title, description, errors, video } = this.state;
    return (
      <>
        <GreetingContainer />
        <div className="video-upload-main">
          <div className="side-bar-whole-2"><SidebarContainer /></div>
          <div className="other-div">
            <div className="upload-form-details">
              <form id="upload" className="post-file-form" onSubmit={this.submit}>
                <input ref={this.fileInput} id="file-upload" type="file" accept="video/*" onChange={this.handleFile} className="choose-file-upload" disabled={loading} />
                <label htmlFor="file-upload" className="custom-file-upload">SELECT FILE</label>
                <p className="selected-file">{video ? video.name : "No file selected"}</p>
                <input type="text" placeholder="Title (required)" aria-label="Title" onChange={e => this.setState({ title: e.target.value })} className="upload-form-field"
                  value={title} id="upload-form-title" disabled={loading} />
                <textarea id="upload-form-description" aria-label="Description" onChange={e => this.setState({ description: e.target.value })} className="upload-form-field"
                  placeholder="Description (required)" value={description} rows="4" disabled={loading} />
                {loading && <p role="status">Uploading...</p>}
                <div className="upload-buttons">
                  <button type="submit" className="upload-submit" disabled={loading}>SUBMIT</button>
                  <button type="button" onClick={this.cancelUpload} id="cancel" className="cancel" disabled={loading}>CANCEL</button>
                </div>
                {errors.length > 0 && <ul role="alert" className="upload-errors">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
              </form>
            </div>
          </div>
        </div>
      </>
    );
  }
}

export default withRouter(VideoUpload);
