import React from "react";
import { Link } from "react-router";

class CommentForm extends React.Component {
  state = { newCommentBody: "", pending: false, error: "" };

  handleComment = (e) => {
    e.preventDefault();
    if (this.state.pending || !this.state.newCommentBody.trim() || !this.props.currentUser || window.viewtubeReadOnlyDemo) return;
    this.setState({ pending: true, error: "" });
    this.props.postComment(this.props.videoId, this.state.newCommentBody.trim()).then(() => {
      this.setState({ newCommentBody: "" });
    }).catch(() => {
      this.setState({ error: "Could not post your comment. Please try again." });
    }).finally(() => this.setState({ pending: false }));
  };

  render() {
    const { currentUser } = this.props;
    const { newCommentBody, pending, error } = this.state;
    const readOnly = window.viewtubeReadOnlyDemo;
    const canComment = currentUser && !readOnly;
    return (
      <form className="comment-form" onSubmit={this.handleComment}>
        <div className="comments-count">
          <p>{this.props.comments.length} Comments</p>
        </div>
        <div className="comment-input">
          <div className="comment-input-icon">
            {currentUser ? <p className="comment-initial">{currentUser.first_name?.[0] || "?"}</p> : <i aria-hidden="true" className="fas fa-user-circle" />}
          </div>
          {canComment ? <input type="text" aria-label="Add a public comment" value={newCommentBody}
            onChange={e => this.setState({ newCommentBody: e.target.value, error: "" })}
            className="comment-input-text" placeholder="Add a public comment..." disabled={pending} />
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
