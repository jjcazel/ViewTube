import React from "react";

const CommentIndexItem = ({ comment, currentUser, deleteComment }) => {
  const [pending, setPending] = React.useState(false);
  const inFlight = React.useRef(false);
  const [error, setError] = React.useState("");
  const canDelete = !window.viewtubeReadOnlyDemo && currentUser && currentUser.id === comment.user_id;
  const remove = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try { await deleteComment(comment.id); }
    catch (_) { inFlight.current = false; setError("Could not delete this comment."); setPending(false); }
  };
  return (
    <li className="comment-item">
      <div className="comment-item-icon"><p>{comment.first_name?.[0] || "?"}</p></div>
      <div className="comment-username-body">
        <div className="comment-username">{comment.first_name} {comment.last_name}</div>
        <div className="comment-body">{comment.body}</div>
        {error && <p role="alert" className="form-error">{error}</p>}
      </div>
      {canDelete && <div className="comment-delete">
        <button className="comment-delete-btn" type="button" onClick={remove} disabled={pending} aria-label="Delete comment">DELETE</button>
      </div>}
    </li>
  );
};

export default CommentIndexItem;
