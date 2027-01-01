import React from "react";
import { Link } from "react-router";

class CommentForm extends React.Component {
  state = { newCommentBody: "", pending: false, error: "" };

  componentDidMount() { this.active = true; }

  componentWillUnmount() { this.active = false; }

  handleComment = async (e) => {
    e.preventDefault();
    if (this.inFlight || !this.state.newCommentBody.trim() || !this.props.currentUser || window.viewtubeReadOnlyDemo) return;
    this.inFlight = true;
    this.setState({ pending: true, error: "" });
    try {
      await this.props.postComment(this.props.videoId, this.state.newCommentBody.trim());
      if (this.active) this.setState({ newCommentBody: "" });
    } catch (_) {
      if (this.active) this.setState({ error: "Could not post your comment. Please try again." });
    } finally {
      this.inFlight = false;
      if (this.active) this.setState({ pending: false });
    }
  };

  render() {
    const { currentUser } = this.props;
    const { newCommentBody, pending, error } = this.state;
    const readOnly = window.viewtubeReadOnlyDemo;
    const canComment = currentUser && !readOnly;
    return (
      <form className="comment-form" onSubmit={this.handleComment} aria-busy={pending}>
        <div className="comments-count">
          <p>{this.props.comments.length} Comments</p>
        </div>
        <div className="comment-input">
          <div className="comment-input-icon">
            {currentUser ? <p className="comment-initial">{currentUser.first_name?.[0] || "?"}</p> : <i aria-hidden="true" className="fas fa-user-circle" />}
          </div>
          {canComment ? <input type="text" aria-label="Add a public comment" value={newCommentBody}
            onChange={e => this.setState({ newCommentBody: e.target.value, error: "" })}
            className="comment-input-text" placeholder="Add a public comment..." readOnly={pending} />
            : readOnly ? <p className="comment-input-text">Comments are read-only in this demo.</p>
            : <Link className="comment-input-text guest-comment" to="/signin">Sign in to add a public comment…</Link>}
        </div>
        {canComment && <div className="comment-form-buttons">
          <div className="comment-buttons-div">
            <button type="button" className="comment-cancel-btn" disabled={pending}
              onClick={() => this.setState({ newCommentBody: "", error: "" })}>CANCEL</button>
            <button type="submit" className={newCommentBody.trim() && !pending ? "comment-comment-btn-blue" : "comment-comment-btn"}
              disabled={!newCommentBody.trim() || pending}>{pending ? "POSTING…" : "COMMENT"}</button>
          </div>
        </div>}
        {error && <p role="alert" className="form-error">{error}</p>}
      </form>
    );
  }
}

export default CommentForm;
