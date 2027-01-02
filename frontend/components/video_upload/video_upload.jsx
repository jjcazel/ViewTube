import React from "react";
import { withRouter } from "../../util/route_util";

class VideoUpload extends React.Component {
  state = { video: null, title: "", description: "", loading: false, errors: [], confirmDiscard: false };
  fileInput = React.createRef();
  dialog = React.createRef();
  returnFocus = null;

  componentDidMount() {
    this.returnFocus = document.activeElement;
    this.dialog.current.showModal();
  }

  componentWillUnmount() {
    if (this.dialog.current?.open) this.dialog.current.close();
    this.returnFocus?.focus();
  }

  close = () => {
    if (this.state.loading) return;
    const origin = this.props.location.state?.background;
    this.props.history.replace(origin?.pathname ? origin.pathname + (origin.search || "") : "/");
  };

  requestClose = () => {
    if (this.state.loading) return;
    if (this.state.video || this.state.title.trim() || this.state.description.trim()) {
      this.setState({ confirmDiscard: true });
    } else {
      this.close();
    }
  };

  handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const maxMB = window.viewtubeRestrictedDemo ? 25 : 100;
    if (!/\.(mp4|webm|mov)$/i.test(file.name) || file.size > maxMB * 1024 * 1024) {
      e.target.value = "";
      this.setState({ video: null, errors: [`Choose an MP4, WebM or MOV video up to ${maxMB} MB.`] });
      return;
    }
    this.setState(state => ({ video: file, title: state.title || file.name.replace(/\.[^.]+$/, ""), errors: [] }));
  };

  submit = (e) => {
    e.preventDefault();
    if (this.state.loading) return;
    const { video, title, description } = this.state;
    if (!video || !title.trim() || !description.trim()) {
      this.setState({ errors: ["Choose a video and enter its title and description."] });
      return;
    }
    this.setState({ loading: true, errors: [], confirmDiscard: false });
    const data = new FormData();
    data.append("title", title.trim());
    data.append("description", description.trim());
    data.append("video", video);
    this.props.createVideo(data).then((action) => {
      const id = Object.keys(action.video)[0];
      if (!id) throw new Error("Missing upload response");
      this.props.history.replace(`/videos/${id}`);
    }).catch(error => {
      const messages = error.responseJSON;
      this.setState({ loading: false, errors: Array.isArray(messages) ? messages.filter(message => typeof message === "string") : ["Upload failed. Please try again."] });
    });
  };

  render() {
    const { loading, title, description, errors, video, confirmDiscard } = this.state;
    return (
      <dialog ref={this.dialog} className="upload-dialog" aria-labelledby="upload-heading"
        onCancel={e => { e.preventDefault(); this.requestClose(); }}
        onClick={e => { if (e.target === e.currentTarget) this.requestClose(); }}>
        <div className="upload-form-details">
          <div className="dialog-heading">
            <h1 id="upload-heading">Upload a video</h1>
            <button type="button" className="icon-button close-dialog" aria-label="Close upload" title="Close upload" disabled={loading} onClick={this.requestClose}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>
            </button>
          </div>
          <p className="upload-help">Share a video from your device. MP4, WebM or MOV · up to {window.viewtubeRestrictedDemo ? 25 : 100} MB. {window.viewtubeRestrictedDemo && "Demo library: 20 uploads maximum. Upload only material you may share publicly."}</p>
          <form id="upload" className="post-file-form" onSubmit={this.submit}>
            <input ref={this.fileInput} id="file-upload" type="file" accept="video/mp4,video/webm,video/quicktime,.mov" onChange={this.handleFile} className="choose-file-upload" disabled={loading} />
            <label htmlFor="file-upload" className="custom-file-upload">{video ? "CHANGE FILE" : "SELECT FILE"}</label>
            <p className="selected-file" aria-live="polite">{video ? video.name : "No file selected"}</p>
            <input type="text" placeholder="Title (required)" aria-label="Title" maxLength={150} onChange={e => this.setState({ title: e.target.value })} className="upload-form-field"
              value={title} id="upload-form-title" disabled={loading} />
            <textarea id="upload-form-description" aria-label="Description" maxLength={10000} onChange={e => this.setState({ description: e.target.value })} className="upload-form-field"
              placeholder="Description (required)" value={description} rows="4" disabled={loading} />
            {loading && <p role="status">Uploading… Please keep this window open.</p>}
            {errors.length > 0 && <ul role="alert" className="upload-errors">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
            {confirmDiscard ? <div className="discard-confirmation" role="group" aria-label="Discard upload draft?">
              <p>Discard this upload draft?</p>
              <div className="upload-buttons"><button type="button" className="upload-submit" onClick={() => this.setState({ confirmDiscard: false })}>KEEP EDITING</button>
                <button type="button" onClick={this.close} className="cancel">DISCARD DRAFT</button></div>
            </div> : <div className="upload-buttons">
              <button type="submit" className="upload-submit" disabled={loading}>SUBMIT</button>
              <button type="button" onClick={this.requestClose} id="cancel" className="cancel" disabled={loading}>CANCEL</button>
            </div>}
          </form>
        </div>
      </dialog>
    );
  }
}

export default withRouter(VideoUpload);
