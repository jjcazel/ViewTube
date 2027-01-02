class Api::VideosController < ApplicationController
  MAX_VIDEO_BYTES = 100.megabytes
  VIDEO_TYPES = %w[video/mp4 video/webm video/quicktime].freeze

  rate_limit to: 10, within: 1.hour, only: :create, store: DemoPolicy::RATE_LIMIT_STORE,
             if: -> { DemoPolicy.restricted? && DemoPolicy.tester?(current_user) },
             by: -> { "demo-tester" },
             with: -> { render json: ['Upload limit reached. Try again later.'], status: :too_many_requests }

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

    max_bytes = DemoPolicy.restricted? ? DemoPolicy::MAX_VIDEO_BYTES : MAX_VIDEO_BYTES
    upload = params[:video]
    unless upload.is_a?(ActionDispatch::Http::UploadedFile) && upload.size.positive? &&
           upload.size <= max_bytes
      return render json: ["Choose a video no larger than #{max_bytes / 1.megabyte} MB."], status: 422
    end

    # Inspect the actual bytes, not the extension or browser-supplied MIME.
    content_type = Marcel::MimeType.for(upload.tempfile)
    upload.tempfile.rewind
    unless VIDEO_TYPES.include?(content_type)
      return render json: ['Choose an MP4, WebM, or MOV video.'], status: 422
    end

    if DemoPolicy.restricted?
      # Serialize the count and insert across requests/instances for the single
      # tester account. Count all of its catalog records.
      save_demo_upload(upload, content_type)
    else
      save_upload(upload, content_type)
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

  def save_demo_upload(upload, content_type)
    blob = nil
    current_user.with_lock do
      if current_user.videos.count >= DemoPolicy::MAX_UPLOADS
        return render json: ['The demo library is full (20 uploads). Delete an old upload first.'], status: 422
      end
      @video = current_user.videos.build(video_params)
      unless @video.valid?
        return render json: @video.errors.full_messages, status: 422
      end

      # Upload before committing catalog metadata. A failed object-store write
      # must not leave users with a permanently unplayable video row.
      blob = ActiveStorage::Blob.build_after_unfurling(
        io: upload.tempfile, filename: upload.original_filename,
        content_type: content_type, identify: false
      )
      blob.save!
      blob.upload_without_unfurling(upload.tempfile)
      @video.video.attach(blob)
      @video.save!
    end
    render :show, status: :created
  rescue ActiveRecord::RecordInvalid => error
    remove_failed_demo_blob(blob)
    render json: error.record.errors.full_messages, status: 422
  rescue Aws::S3::Errors::ServiceError, Seahorse::Client::NetworkingError, ActiveStorage::IntegrityError => error
    # Log the exception type, not its potentially sensitive message or URL.
    Rails.logger.warn("Demo storage upload failed: #{error.class.name}")
    remove_failed_demo_blob(blob)
    render json: ['Video storage is temporarily unavailable. Please try again.'], status: :service_unavailable
  end

  def remove_failed_demo_blob(blob)
    return unless blob && !ActiveStorage::Blob.exists?(key: blob.key)

    blob.service.delete(blob.key)
  rescue StandardError => error
    # Never report credentials or signed URLs in failure messages.
    Rails.logger.warn("Could not remove a failed demo upload: #{error.class.name}")
  end

  def save_upload(upload, content_type)
    @video = current_user.videos.build(video_params)
    @video.video.attach(io: upload.tempfile, filename: upload.original_filename,
                        content_type: content_type, identify: false)
    if @video.save
      render :show, status: :created
    else
      render json: @video.errors.full_messages, status: 422
    end
  end

  def video_params
    params.permit(:title, :description)
  end
end
