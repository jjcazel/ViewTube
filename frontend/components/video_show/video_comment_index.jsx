import React from "react";
import CommentIndexItem from "./video_comment_index_item";

class CommentIndex extends React.Component {
  render() {
    let currentUser = this.props.currentUser;
    let comments = this.props.comments.map((comment) => {
      return (
        <CommentIndexItem
          key={comment.id}
          comment={comment}
          currentUser={currentUser}
          deleteComment={this.props.deleteComment}
        />
      );
    });

    return (
      <div>
        <ul>{comments}</ul>
      </div>
    );
  }
}

export default CommentIndex;
