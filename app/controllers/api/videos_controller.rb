class Api::VideosController < ApplicationController
  MAX_VIDEO_BYTES = 100.megabytes
  VIDEO_TYPES = %w[video/mp4 video/webm video/quicktime].freeze

  def index
    @videos = Video.joins(:video_attachment).with_attached_video.includes(:creator)
    @videos = @videos.where(creator_id: params[:user_id]) if params[:user_id].present?

    if params[:search].present?
      return render json: ['Invalid search query.'], status: :bad_request unless params[:search].is_a?(String)

      words = params[:search].first(200).split.first(10)
      terms = words.map do |word|
        term = "%#{ActiveRecord::Base.sanitize_sql_like(word)}%"
        Video.where("videos.title ILIKE :term OR videos.description ILIKE :term", term: term)
      end
      @videos = @videos.merge(terms.reduce(:or)) if terms.any?
    end
    @videos = @videos.order(created_at: :desc, id: :desc)
  end

  def show
    @video = Video.find(params[:id])
    return render json: ['Video not found.'], status: :not_found unless @video.video.attached?

    render :show
  end

  def create
    return unless authorized_user?

    upload = params[:video]
    unless upload.is_a?(ActionDispatch::Http::UploadedFile) && upload.size.positive? &&
           upload.size <= MAX_VIDEO_BYTES
      return render json: ['Choose a video no larger than 100 MB.'], status: 422
    end

    # Inspect the actual bytes, not the extension or browser-supplied MIME.
    content_type = Marcel::MimeType.for(upload.tempfile)
    upload.tempfile.rewind
    unless VIDEO_TYPES.include?(content_type)
      return render json: ['Choose an MP4, WebM, or MOV video.'], status: 422
    end

    @video = current_user.videos.build(video_params)
    @video.video.attach(io: upload.tempfile, filename: upload.original_filename,
                        content_type: content_type, identify: false)
    if @video.save
      render :show, status: :created
    else
      render json: @video.errors.full_messages, status: 422
    end
  end

  def destroy
    return unless authorized_user?

    @video = Video.find(params[:id])
    return unless authorized_user?(@video.creator_id)

    @video.destroy!
    render json: { id: @video.id }
  end

  private

  def video_params
    params.permit(:title, :description)
  end
end
