import type { Locale } from "../config";

export const errorCatalog = {
  unexpected: {
    mn: "Үйлдлийг гүйцэтгэж чадсангүй. Дахин оролдоно уу.",
    en: "Could not complete the action. Please try again.",
    zh: "无法完成操作，请重试。",
  },
  network: {
    mn: "Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.",
    en: "Could not connect to the server. Check your connection and try again.",
    zh: "无法连接服务器，请检查网络连接后重试。",
  },
  required: {
    mn: "Заавал бөглөх талбаруудыг гүйцээнэ үү.",
    en: "Complete all required fields.",
    zh: "请填写所有必填项。",
  },
  fieldRequired: {
    mn: "Энэ талбарыг бөглөнө үү.",
    en: "Fill in this field.",
    zh: "请填写此项。",
  },
  invalid: {
    mn: "Оруулсан утгыг шалгана уу.",
    en: "Check the value entered.",
    zh: "请检查输入的值。",
  },
  email: {
    mn: "Зөв имэйл хаяг оруулна уу.",
    en: "Enter a valid email address.",
    zh: "请输入有效的电子邮箱地址。",
  },
  password: {
    mn: "Нууц үгээ оруулна уу.",
    en: "Enter your password.",
    zh: "请输入密码。",
  },
  phone: {
    mn: "Зөв утасны дугаар оруулна уу.",
    en: "Enter a valid phone number.",
    zh: "请输入有效的电话号码。",
  },
  url: {
    mn: "Зөв холбоос оруулна уу.",
    en: "Enter a valid URL.",
    zh: "请输入有效的网址。",
  },
  minLength: {
    mn: "Хамгийн багадаа {limit} тэмдэгт оруулна уу.",
    en: "Enter at least {limit} characters.",
    zh: "请至少输入 {limit} 个字符。",
  },
  maxLength: {
    mn: "Текстийн урт хэтэрсэн. Энэ талбарын дээд хязгаар: {limit} тэмдэгт.",
    en: "The text is too long. This field allows up to {limit} characters.",
    zh: "文字过长。此字段最多允许 {limit} 个字符。",
  },
  minimum: {
    mn: "{limit} буюу түүнээс их утга оруулна уу.",
    en: "Enter a value of at least {limit}.",
    zh: "请输入不小于 {limit} 的值。",
  },
  maximum: {
    mn: "{limit} буюу түүнээс бага утга оруулна уу.",
    en: "Enter a value no greater than {limit}.",
    zh: "请输入不大于 {limit} 的值。",
  },
  greaterThan: {
    mn: "{limit}-аас их утга оруулна уу.",
    en: "Enter a value greater than {limit}.",
    zh: "请输入大于 {limit} 的值。",
  },
  lessThan: {
    mn: "{limit}-аас бага утга оруулна уу.",
    en: "Enter a value less than {limit}.",
    zh: "请输入小于 {limit} 的值。",
  },
  minItems: {
    mn: "Хамгийн багадаа {limit} сонголт хийнэ үү.",
    en: "Select at least {limit} items.",
    zh: "请至少选择 {limit} 项。",
  },
  maxItems: {
    mn: "{limit}-аас ихгүй сонголт хийнэ үү.",
    en: "Select no more than {limit} items.",
    zh: "请选择不超过 {limit} 项。",
  },
  number: {
    mn: "Зөв тоон утга оруулна уу.",
    en: "Enter a valid number.",
    zh: "请输入有效的数字。",
  },
  selection: {
    mn: "Зөв сонголт хийнэ үү.",
    en: "Select a valid option.",
    zh: "请选择有效的选项。",
  },
  validation: {
    mn: "Оруулсан мэдээллээ шалгаж, алдаатай талбаруудыг засна уу.",
    en: "Check your information and correct the invalid fields.",
    zh: "请检查所填信息并更正无效字段。",
  },
  unauthorized: {
    mn: "Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.",
    en: "Your session has expired. Please sign in again.",
    zh: "登录已过期，请重新登录。",
  },
  credentials: {
    mn: "Имэйл эсвэл нууц үг буруу байна.",
    en: "Invalid email or password.",
    zh: "邮箱或密码错误。",
  },
  resetInvalid: {
    mn: "Нууц үг сэргээх холбоос буруу эсвэл хугацаа нь дууссан байна. Шинэ холбоос авна уу.",
    en: "The reset link is invalid or expired. Request a new link.",
    zh: "重置链接无效或已过期，请申请新链接。",
  },
  resetUsed: {
    mn: "Нууц үг сэргээх холбоосыг аль хэдийн ашигласан байна. Шинэ холбоос авна уу.",
    en: "This reset link has already been used. Request a new link.",
    zh: "此重置链接已使用，请申请新链接。",
  },
  forbidden: {
    mn: "Энэ үйлдлийг хийх эрх хүрэлцэхгүй байна.",
    en: "You do not have permission to perform this action.",
    zh: "您无权执行此操作。",
  },
  notFound: {
    mn: "Хүссэн мэдээлэл олдсонгүй. Жагсаалтаа шинэчилнэ үү.",
    en: "The requested record was not found. Refresh the list.",
    zh: "未找到所需记录，请刷新列表。",
  },
  conflict: {
    mn: "Мэдээлэл өөрчлөгдсөн байна. Дахин ачаалаад өөрчлөлтөө шалгана уу.",
    en: "This record has changed. Reload it and review your changes.",
    zh: "记录已更改，请重新加载并检查您的修改。",
  },
  rateLimit: {
    mn: "Хэт олон хүсэлт илгээсэн байна. Түр хүлээгээд дахин оролдоно уу.",
    en: "Too many attempts. Wait a moment and try again.",
    zh: "尝试次数过多，请稍后重试。",
  },
  server: {
    mn: "Серверт алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.",
    en: "A server error occurred. Please try again shortly.",
    zh: "服务器发生错误，请稍后重试。",
  },
  emailInUse: {
    mn: "Энэ имэйл хаяг бүртгэлтэй байна. Өөр хаяг оруулна уу.",
    en: "This email address is already in use. Enter a different address.",
    zh: "此邮箱已被使用，请输入其他邮箱。",
  },
  registerTaken: {
    mn: "Энэ регистрийн дугаартай харилцагч бүртгэлтэй байна.",
    en: "A client with this registration number already exists.",
    zh: "此注册号码对应的客户已存在。",
  },
  branch: {
    mn: "Хүчинтэй салбар сонгоно уу.",
    en: "Select a valid branch.",
    zh: "请选择有效的分所。",
  },
  role: {
    mn: "Хүчинтэй эрхийн түвшин сонгоно уу.",
    en: "Select a valid role.",
    zh: "请选择有效的角色。",
  },
  lastAdmin: {
    mn: "Дор хаяж нэг идэвхтэй админ үлдэх ёстой.",
    en: "At least one active administrator must remain.",
    zh: "必须保留至少一位有效的管理员。",
  },
  protectedPermissions: {
    mn: "Супер админы үндсэн эрхийг хасах эсвэл бусад эрхийн түвшинд шилжүүлэх боломжгүй.",
    en: "Super administrator permissions cannot be removed or assigned to other roles.",
    zh: "不能移除管理员权限或将其分配给其他角色。",
  },
  upload: {
    mn: "Файлыг байршуулж чадсангүй. Дахин оролдоно уу.",
    en: "Could not upload the file. Please try again.",
    zh: "无法上传文件，请重试。",
  },
  uploadKey: {
    mn: "Зураг эсвэл файлын мэдээлэл буруу байна. Дахин сонгож байршуулна уу.",
    en: "The image or file reference is invalid. Select and upload it again.",
    zh: "图片或文件信息无效，请重新选择并上传。",
  },
  uploadMissing: {
    mn: "Байршуулсан файл олдсонгүй. Дахин байршуулна уу.",
    en: "The uploaded file was not found. Upload it again.",
    zh: "未找到上传的文件，请重新上传。",
  },
  imageInvalid: {
    mn: "JPG, PNG эсвэл WebP төрлийн хүчинтэй зураг сонгоно уу.",
    en: "Choose a valid JPG, PNG, or WebP image.",
    zh: "请选择有效的 JPG、PNG 或 WebP 图片。",
  },
  fileInvalid: {
    mn: "Файлын төрөл эсвэл хэмжээ буруу байна.",
    en: "The file type or size is invalid.",
    zh: "文件类型或大小无效。",
  },
  mp4: {
    mn: "MP4 төрлийн хүчинтэй видео сонгоно уу.",
    en: "Choose a valid MP4 video.",
    zh: "请选择有效的 MP4 视频。",
  },
  videoNotAllowed: {
    mn: "Энэ хэсэгт видео байрлуулах боломжгүй.",
    en: "Video uploads are not allowed here.",
    zh: "此处不允许上传视频。",
  },
  imageSize: {
    mn: "Зураг 10 MB-аас ихгүй байх ёстой.",
    en: "The image must be 10 MB or smaller.",
    zh: "图片不得超过 10 MB。",
  },
  videoSize: {
    mn: "Видео 100 MB-аас ихгүй байх ёстой.",
    en: "The video must be 100 MB or smaller.",
    zh: "视频不得超过 100 MB。",
  },
  videoOptimize: {
    mn: "Видеог боловсруулж чадсангүй. Өөр MP4 файл сонгоно уу.",
    en: "Could not process the video. Choose another MP4 file.",
    zh: "无法处理视频，请选择其他 MP4 文件。",
  },
  uploadOwner: {
    mn: "Файлын эзэмшигчийг зөвхөн профайлын зурагт тохируулж болно.",
    en: "An upload owner can only be specified for profile photos.",
    zh: "只有头像上传可以指定所有者。",
  },
  permissionsUnique: {
    mn: "Зөвшөөрөгдсөн үйлдлүүд давхцах ёсгүй.",
    en: "Permissions must be unique.",
    zh: "权限不能重复。",
  },
  permissionDependency: {
    mn: "Сонгосон үйлдэлд шаардлагатай харах эрхийг мөн идэвхжүүлнэ үү.",
    en: "Enable the read permission required by the selected action.",
    zh: "请同时启用所选操作需要的查看权限。",
  },
  updateRequired: {
    mn: "Шинэчлэх мэдээллээс дор хаяж нэг талбар оруулна уу.",
    en: "Provide at least one field to update.",
    zh: "请至少提供一个要更新的字段。",
  },
  refresh: {
    mn: "Зарим мэдээллийг шинэчилж чадсангүй. Дахин оролдоно уу.",
    en: "Some information could not be refreshed. Please try again.",
    zh: "部分信息无法刷新，请重试。",
  },
  load: {
    mn: "Мэдээллийг ачаалж чадсангүй. Дахин оролдоно уу.",
    en: "Could not load the information. Please try again.",
    zh: "无法加载信息，请重试。",
  },
} as const satisfies Record<string, Record<Locale, string>>;

export type ErrorKey = keyof typeof errorCatalog;

export function errorText(
  locale: Locale,
  key: ErrorKey,
  values: Record<string, string | number> = {},
): string {
  return errorCatalog[key][locale].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    String(values[name] ?? placeholder),
  );
}
