import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const apiLogSchema = new Schema(
  {
    provider: {
      type: String,
      required: true,
      index: true,
    },
    endpointId: {
      type: String,
      required: true,
      index: true,
    },
    httpMethod: {
      type: String,
      enum: ['GET', 'POST'],
      required: true,
    },
    requestUrlSanitized: {
      type: String,
      required: true,
    },
    queryParamsSanitized: {
      type: Schema.Types.Mixed,
      default: {},
    },
    statusCode: {
      type: Number,
      default: null,
    },
    success: {
      type: Boolean,
      required: true,
      index: true,
    },
    cached: {
      type: Boolean,
      required: true,
      default: false,
    },
    latencyMs: {
      type: Number,
      required: true,
      min: 0,
    },
    estimatedCredits: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    errorCode: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    requestedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'api_logs',
    timestamps: false,
    versionKey: false,
  },
);

apiLogSchema.index({ provider: 1, endpointId: 1, requestedAt: -1 });
apiLogSchema.index({ success: 1, requestedAt: -1 });

export type ApiLogDocument = InferSchemaType<typeof apiLogSchema>;

export const ApiLogModel =
  (mongoose.models.ApiLog as mongoose.Model<ApiLogDocument> | undefined) ??
  mongoose.model<ApiLogDocument>('ApiLog', apiLogSchema);
