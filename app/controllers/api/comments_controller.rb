class Api::CommentsController < ApplicationController
  def create
    return unless authorized_user?

    video = Video.find(params[:video_id])
    @comment = video.comments.build(body: params[:body], user: current_user)
    if @comment.save
      render :show, status: :created
    else
      render json: @comment.errors.full_messages, status: 422
    end
  end

  def destroy
    return unless authorized_user?

    @comment = Comment.find(params[:id])
    return unless authorized_user?(@comment.user_id)

    @comment.destroy!
    render :show
  end
end
