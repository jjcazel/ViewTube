class Api::CommentsController < ApplicationController
  def create
    return unless authorized_user?

    video = Video.find(params[:video_id])
    @comment = video.comments.build(body: params[:body], user: current_user)
    if DemoPolicy.restricted?
      current_user.with_lock do
        if current_user.comments.count >= 100
          return render json: ['The demo comment limit has been reached.'], status: 422
        end
        save_comment
      end
    else
      save_comment
    end
  end

  def destroy
    return unless authorized_user?

    @comment = Comment.find(params[:id])
    return unless authorized_user?(@comment.user_id)

    @comment.destroy!
    render :show
  end

  private

  def save_comment
    if @comment.save
      render :show, status: :created
    else
      render json: @comment.errors.full_messages, status: 422
    end
  end
end
