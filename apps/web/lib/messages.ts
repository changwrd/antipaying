import { walletMessages } from "./wallet-messages";
import { workspaceMessages } from "./workspace-messages";
import { publicMessages } from "./public-messages";
import { accessMessages } from "./access-messages";
import { locales } from "../../../packages/i18n/src/locales";
export const languages = [
	"English",
	"简体中文",
	"Español",
	"العربية",
	"Français",
	"עברית",
	"Deutsch",
	"한국어",
	"日本語",
];
import { reportMessages } from "./report-messages";
import { scanMessages } from "./scan-messages";
import { guestMessages } from "./guest-messages";
import { homeMessages } from "./home-messages";
const rows = {
	...homeMessages,
	...guestMessages,
	joinPolicy:
		"Reviewer and Distributor invitations do not require MFA. Owners must sign in with MFA within 10 minutes before joining.|审核员和分发员接受邀请无需多重验证。所有者须在加入前 10 分钟内通过多重验证登录。|Revisores y distribuidores pueden aceptar sin MFA. Los propietarios deben iniciar sesión con MFA en los 10 minutos previos.|لا يتطلب قبول دعوة المراجع أو الموزع تحققًا متعدد العوامل. على المالك تسجيل الدخول بهذا التحقق خلال الدقائق العشر السابقة للانضمام.|Les réviseurs et distributeurs peuvent accepter sans MFA. Les propriétaires doivent se connecter avec MFA dans les 10 minutes précédant l’adhésion.|קבלת הזמנה כבודק או כמפיץ אינה דורשת אימות רב־שלבי. הבעלים חייבים להיכנס עם אימות רב־שלבי בעשר הדקות שלפני ההצטרפות.|Prüfer und Verteiler können ohne MFA beitreten. Eigentümer müssen sich in den 10 Minuten davor mit MFA anmelden.|검토자와 배포자는 MFA 없이 초대를 수락할 수 있습니다. 소유자는 가입 전 10분 이내에 MFA로 로그인해야 합니다.|レビュアーと配布担当者は MFA なしで招待を承諾できます。所有者は参加前の10分以内に MFA でログインしてください。",
	joinFailed:
		"Sign in with the invited email and check the code. Ask the owner for a new invitation if the code expired or was used.|请用受邀邮箱登录并检查邀请码。若已过期或使用，请联系所有者重新邀请。|Inicia sesión con el correo invitado y revisa el código. Si caducó o ya se usó, pide otra invitación al propietario.|سجّل الدخول بالبريد المدعو وتحقق من الرمز. إذا انتهت صلاحيته أو استُخدم، فاطلب دعوة جديدة من المالك.|Connectez-vous avec l’adresse invitée et vérifiez le code. S’il a expiré ou a déjà servi, demandez une nouvelle invitation au propriétaire.|יש להיכנס עם כתובת הדוא״ל שהוזמנה ולבדוק את הקוד. אם פג תוקפו או שכבר נוצל, יש לבקש הזמנה חדשה מהבעלים.|Mit der eingeladenen E-Mail-Adresse anmelden und den Code prüfen. Bei abgelaufenem oder benutztem Code eine neue Einladung beim Eigentümer anfordern.|초대받은 이메일로 로그인하고 코드를 확인하세요. 만료되었거나 사용한 코드라면 소유자에게 새 초대를 요청하세요.|招待先のメールアドレスでログインし、コードを確認してください。期限切れまたは使用済みの場合は所有者に再招待を依頼してください。",
	checkMember:
		"Check the selected organization and whether this email already belongs to a team member.|请检查所选组织以及此邮箱是否已属于团队成员。|Comprueba la organización seleccionada y si el correo ya pertenece al equipo.|تحقق من المؤسسة المختارة وما إذا كان البريد يخص عضوًا في الفريق بالفعل.|Vérifiez l’organisation choisie et si cette adresse appartient déjà à un membre.|בדקו את הארגון שנבחר ואם הכתובת כבר שייכת לחבר צוות.|Organisation prüfen und nachsehen, ob diese Adresse bereits zum Team gehört.|선택한 조직과 해당 이메일이 이미 팀에 등록되어 있는지 확인하세요.|選択した組織と、このメールアドレスがすでにメンバーに登録されていないか確認してください。",
	...scanMessages,
	...reportMessages,
	lastOwner:
		"Only owner · add another owner before changing access|唯一所有者 · 请先添加其他所有者|Único propietario · añade otro antes de cambiar el acceso|المالك الوحيد · أضف مالكًا آخر قبل تعديل الوصول|Propriétaire unique · ajoutez un autre propriétaire avant toute modification|בעלים יחיד · יש להוסיף בעלים לפני שינוי הגישה|Einziger Inhaber · zuerst weiteren Inhaber hinzufügen|유일한 소유자 · 권한 변경 전에 소유자를 추가하세요|唯一の所有者です。変更前に所有者を追加してください",
	inviteList:
		"Invitations|邀请|Invitaciones|الدعوات|Invitations|הזמנות|Einladungen|초대|招待",
	inviteLife:
		"Valid for 48 hours. Share privately with the invited person.|有效期48小时。请私下发给受邀人。|Válido 48 horas. Compártelo en privado con la persona invitada.|صالح لمدة 48 ساعة. أرسله إلى المدعو على انفراد.|Valable 48 h. À transmettre en privé à la personne invitée.|בתוקף ל־48 שעות. יש למסור למוזמן בפרטיות.|48 Stunden gültig. Nur privat mit der eingeladenen Person teilen.|48시간 유효합니다. 초대 대상자에게만 전달하세요.|48時間有効です。招待した方だけにお伝えください。",
	sameRole:
		"Select a different role.|请选择其他角色。|Elige otro rol.|اختر دورًا آخر.|Choisissez un autre rôle.|בחרו תפקיד אחר.|Andere Rolle auswählen.|다른 역할을 선택하세요.|別の役割を選択してください。",
	withFactor:
		"With MFA|已使用多因素验证|Con MFA|مع التحقق المتعدد|Avec MFA|עם אימות רב־שלבי|Mit MFA|다단계 인증 사용|多要素認証あり",
	withoutFactor:
		"Without MFA|未使用多因素验证|Sin MFA|دون تحقق متعدد|Sans MFA|ללא אימות רב־שלבי|Ohne MFA|다단계 인증 미사용|多要素認証なし",
	sessionStep:
		"To end other sessions, sign in with MFA within the last 10 minutes.|结束其他会话前，请在十分钟内使用多因素验证登录。|Para cerrar otras sesiones, inicia sesión con MFA en los últimos 10 minutos.|لإنهاء جلسات أخرى يجب تسجيل الدخول بتحقق متعدد خلال آخر 10 دقائق.|Pour fermer les autres sessions, connectez-vous avec MFA depuis moins de 10 minutes.|לסגירת הפעלות אחרות יש להתחבר עם אימות רב־שלבי בעשר הדקות האחרונות.|Zum Beenden anderer Sitzungen ist eine MFA-Anmeldung innerhalb der letzten 10 Minuten erforderlich.|다른 세션을 종료하려면 최근 10분 이내에 다단계 인증으로 로그인해야 합니다.|他のセッションを終了するには直近10分以内の多要素認証が必要です。",
	skipMain:
		"Skip to content|跳到正文|Saltar al contenido|انتقل إلى المحتوى|Aller au contenu|דילוג לתוכן|Zum Inhalt|본문으로 이동|本文へ移動",
	personal:
		"Save name|保存姓名|Guardar nombre|حفظ الاسم|Enregistrer le nom|שמירת שם|Namen speichern|이름 저장|名前を保存",
	sessionsTitle:
		"Active sessions · last used (UTC)|活动会话 · 上次使用 (UTC)|Sesiones activas · último uso (UTC)|الجلسات النشطة · آخر استخدام (UTC)|Sessions actives · dernier accès (UTC)|הפעלות פעילות · שימוש אחרון (UTC)|Aktive Sitzungen · letzte Nutzung (UTC)|활성 세션 · 마지막 사용 (UTC)|有効なセッション・最終使用 (UTC)",
	thisSession:
		"This session|当前会话|Esta sesión|هذه الجلسة|Cette session|הפעלה זו|Diese Sitzung|현재 세션|現在のセッション",
	endSession:
		"End session|结束会话|Cerrar sesión|إنهاء الجلسة|Fermer la session|סיום הפעלה|Sitzung beenden|세션 종료|セッション終了",
	expiredInvite:
		"Expired|已过期|Caducada|منتهية|Expirée|פג תוקף|Abgelaufen|만료됨|期限切れ",
	expiresInvite:
		"Expires|到期|Caduca|تنتهي|Expiration|תוקף עד|Gültig bis|만료|期限",
	eventType: "Action|操作|Acción|الإجراء|Action|פעולה|Aktion|작업|操作",
	eventDay: "Date|日期|Fecha|التاريخ|Date|תאריך|Datum|날짜|日付",
	lookup:
		"Campaign, actor or record ID|项目、操作人或记录 ID|Campaña, agente o ID de registro|الحملة أو معرّف المستخدم أو السجل|Campagne, acteur ou ID de fiche|קמפיין, מזהה משתמש או רשומה|Kampagne, Nutzer- oder Datensatz-ID|캠페인, 사용자 또는 기록 ID|キャンペーン、実行者または記録 ID",
	investigation:
		"Exception review|异常审核|Revisión de incidencias|مراجعة الاستثناءات|Examen des anomalies|בדיקת חריגות|Abweichungen prüfen|예외 검토|例外の確認",
	caseNote:
		"Internal note|内部备注|Nota interna|ملاحظة داخلية|Note interne|הערה פנימית|Interne Notiz|내부 메모|内部メモ",
	openCase: "Open|待处理|Abierta|مفتوحة|Ouverte|פתוחה|Offen|미해결|未対応",
	investigating:
		"Investigating|调查中|En investigación|قيد التحقيق|En cours|בבדיקה|In Prüfung|조사 중|調査中",
	reviewed:
		"Reviewed|已审核|Revisada|تمت المراجعة|Examinée|נבדקה|Geprüft|검토 완료|確認済み",
	appendNote:
		"Add permanent note|添加永久备注|Añadir nota permanente|إضافة ملاحظة دائمة|Ajouter une note permanente|הוספת הערה קבועה|Dauerhafte Notiz hinzufügen|영구 메모 추가|メモを永久保存",
	caseInfo:
		"Notes are permanent. Review status never changes the amounts.|备注永久保存。审核状态不影响金额。|Las notas son permanentes. El estado no cambia los importes.|الملاحظات دائمة ولا تغير المراجعة المبالغ.|Les notes sont définitives. Le statut ne change pas les montants.|ההערות קבועות. הבדיקה אינה משנה סכומים.|Notizen bleiben erhalten. Der Status ändert keine Beträge.|메모는 영구 보관됩니다. 상태는 금액에 영향을 주지 않습니다.|メモは削除できません。確認状況は金額に影響しません。",
	changeViaEmail:
		"Change password by email|通过邮件修改密码|Cambiar contraseña por correo|تغيير كلمة المرور بالبريد|Changer le mot de passe par e-mail|שינוי סיסמה בדוא״ל|Passwort per E-Mail ändern|이메일로 비밀번호 변경|メールでパスワードを変更",
	sourceRequired:
		"Verify your distributor wallet and use a separate source for each campaign. Refresh the draft before retrying.|请验证分发钱包，每个项目使用独立的付款账户。重试前请刷新草稿。|Verifica tu cartera de distribución y usa una cuenta distinta por campaña. Actualiza el borrador antes de reintentar.|تحقق من محفظة الموزع واستخدم مصدرًا منفصلًا لكل حملة. حدّث المسودة قبل المحاولة.|Vérifiez votre portefeuille de distribution et utilisez un compte distinct par campagne. Actualisez le brouillon avant de réessayer.|יש לאמת את ארנק המפיץ ולהשתמש במקור נפרד לכל קמפיין. יש לרענן את הטיוטה לפני ניסיון נוסף.|Verteiler-Wallet bestätigen und pro Kampagne ein eigenes Quellkonto verwenden. Entwurf vor erneutem Versuch aktualisieren.|배포 지갑을 인증하고 캠페인별로 별도 계정을 사용하세요. 재시도 전에 초안을 새로고침하세요.|配布用ウォレットを認証し、キャンペーンごとに別の送金元を使用してください。再試行前に下書きを更新してください。",
	snapshotBlocked:
		"Reconciliation paused. A reviewer can start a new scan after investigating the failure.|对账已暂停。审核员排查故障后可重新扫描。|Conciliación pausada. Un revisor puede iniciar otro análisis tras investigar el fallo.|توقفت المطابقة. يمكن للمراجع بدء فحص جديد بعد التحقق من العطل.|Rapprochement suspendu. Après analyse de l’échec, un réviseur peut relancer la recherche.|ההתאמה הושהתה. לאחר בירור התקלה ניתן לבקש מהבודק סריקה חדשה.|Abgleich pausiert. Nach Fehlerprüfung kann der Prüfer einen neuen Scan starten.|대사가 중단되었습니다. 검토자가 오류를 조사한 후 다시 스캔할 수 있습니다.|照合が停止しました。原因を確認後、レビュー担当者は再スキャンできます。",
	sessionExpired:
		"Session expired. Sign in again.|会话已过期，请重新登录。|La sesión caducó. Vuelve a entrar.|انتهت الجلسة. سجّل الدخول مجددًا.|Session expirée. Reconnectez-vous.|תוקף ההפעלה פג. יש להתחבר מחדש.|Sitzung abgelaufen. Erneut anmelden.|세션이 만료됐습니다. 다시 로그인하세요.|セッションが切れました。再度ログインしてください。",
	unfinishedSetup:
		"Cancel the unfinished setup, then enroll again.|取消未完成的设置，然后重新注册。|Cancela la configuración pendiente y vuelve a configurar.|ألغِ الإعداد غير المكتمل ثم أعد التسجيل.|Annulez la configuration en attente, puis recommencez.|יש לבטל את ההגדרה שלא הושלמה ולהירשם מחדש.|Offene Einrichtung abbrechen und erneut starten.|미완료 설정을 취소한 후 다시 등록하세요.|未完了の設定をキャンセルし、再登録してください。",
	cancelSetup:
		"Cancel authenticator setup|取消验证器设置|Cancelar configuración del autenticador|إلغاء إعداد تطبيق المصادقة|Annuler la configuration de l’authentificateur|ביטול הגדרת המאמת|Authentifikator-Einrichtung abbrechen|인증 앱 설정 취소|認証アプリの設定をキャンセル",
	releaseUnsigned:
		"Unsigned reservation. Check to release it.|未签名的预留。检查以释放。|Reserva sin firmar. Comprueba para liberarla.|حجز غير موقّع. تحقّق لتحريره.|Réservation non signée. Vérifiez pour la libérer.|הזמנה ללא חתימה. יש לבדוק כדי לשחרר.|Unsignierte Reservierung. Zum Freigeben prüfen.|서명되지 않은 예약입니다. 확인하여 해제하세요.|未署名の予約です。確認して解除してください。",
	blockedSignature:
		"Signature revoked locally. Check the ledger before retrying.|本地签名已撤销。请先检查账本。|Firma revocada localmente. Comprueba el registro antes de reintentar.|أُلغي التوقيع محليًا. تحقّق من السجل قبل إعادة المحاولة.|Signature révoquée localement. Vérifiez le registre avant de réessayer.|החתימה בוטלה מקומית. יש לבדוק את הרשומה לפני ניסיון חוזר.|Signatur lokal gesperrt. Vor erneutem Versuch Ledger prüfen.|로컬 서명이 취소됐습니다. 재시도 전 원장을 확인하세요.|署名はローカルで無効です。再試行前に台帳を確認してください。",
	estimatedFee:
		"Estimated fee|预计费用|Comisión estimada|الرسوم المقدّرة|Frais estimés|עמלה משוערת|Geschätzte Gebühr|예상 수수료|推定手数料",
	feeConsent:
		"I accept this maximum fee. Continue to Freighter to sign?|我同意此最高费用。继续前往 Freighter 签名？|Acepto esta comisión máxima. ¿Continuar a Freighter para firmar?|أوافق على الحد الأقصى للرسوم. هل أتابع للتوقيع في Freighter؟|J’accepte ces frais maximums. Continuer vers Freighter pour signer ?|אני מאשר את העמלה המרבית. להמשיך לחתימה ב־Freighter?|Ich akzeptiere diese Höchstgebühr. In Freighter signieren?|최대 수수료에 동의합니다. Freighter에서 서명하시겠습니까?|この最大手数料に同意し、Freighter で署名しますか？",
	staleQuote:
		"Simulation expired or changed. Simulate again before signing.|模拟已过期或已更改。请在签名前重新模拟。|La simulación caducó o cambió. Simula de nuevo antes de firmar.|انتهت المحاكاة أو تغيّرت. أعدها قبل التوقيع.|Simulation expirée ou modifiée. Relancez-la avant de signer.|ההדמיה פגה או השתנתה. יש לבצע הדמיה מחדש לפני החתימה.|Simulation abgelaufen oder geändert. Vor dem Signieren erneut simulieren.|시뮬레이션이 만료되었거나 변경되었습니다. 서명 전에 다시 실행하세요.|シミュレーションが失効または変更されました。署名前に再実行してください。",
	sampleDownload:
		"Download sample CSV|下载示例 CSV|Descargar CSV de ejemplo|تنزيل نموذج CSV توضيحي|Télécharger l’exemple CSV|הורדת CSV לדוגמה|Beispiel-CSV herunterladen|샘플 CSV 다운로드|サンプル CSV をダウンロード",
	sampleWarning:
		"Sample addresses are for demonstration only. Never send funds to them.|示例地址仅供演示。切勿转账。|Direcciones de demostración. Nunca envíes fondos a ellas.|العناوين للعرض فقط. لا ترسل إليها أموالاً.|Adresses de démonstration uniquement. N’y envoyez jamais de fonds.|כתובות להדגמה בלבד. אין לשלוח אליהן כספים.|Beispieladressen nur zur Demonstration. Kein Geld an sie senden.|예시 주소는 데모 전용입니다. 송금하지 마세요.|サンプルアドレスはデモ専用です。送金しないでください。",
	csvAppend:
		"Add recipients from CSV|从 CSV 添加收款人|Añadir destinatarios desde CSV|إضافة مستفيدين من CSV|Ajouter des bénéficiaires depuis un CSV|הוספת נמענים מקובץ CSV|Empfänger aus CSV hinzufügen|CSV에서 수취인 추가|CSV から受取人を追加",
	addRecipient:
		"Add recipient|添加收款人|Añadir destinatario|إضافة مستفيد|Ajouter un bénéficiaire|הוספת נמען|Empfänger hinzufügen|수취인 추가|受取人を追加",
	removeRecipient:
		"Remove recipient|移除收款人|Eliminar destinatario|إزالة المستفيد|Supprimer le bénéficiaire|הסרת נמען|Empfänger entfernen|수취인 삭제|受取人を削除",
	allocatedXlm:
		"Allocated|已分配|Asignado|المخصّص|Alloué|הוקצה|Zugewiesen|배정액|割当済み",
	remainingBudget:
		"Remaining budget|剩余预算|Presupuesto restante|الميزانية المتبقية|Budget restant|תקציב שנותר|Restbudget|잔여 예산|残りの予算",
	overBudget:
		"Over budget by|超出预算|Exceso de presupuesto|تجاوز الميزانية بمقدار|Dépassement|חריגה מהתקציב|Budgetüberschreitung|예산 초과액|予算超過額",
	reviewRows:
		"Check recipient details and match the total to the budget.|检查收款人信息并确保总额与预算一致。|Revisa los destinatarios y ajusta el total al presupuesto.|راجع بيانات المستفيدين وطابق الإجمالي مع الميزانية.|Vérifiez les bénéficiaires et faites correspondre le total au budget.|יש לבדוק את הנמענים ולהתאים את הסכום לתקציב.|Empfänger prüfen und Gesamtsumme an das Budget anpassen.|수취인 정보를 확인하고 합계를 예산에 맞추세요.|受取人情報を確認し、合計を予算に合わせてください。",
	idError:
		"ID · 1–64 (A–Z, a–z, 0–9, _, -)|编号 · 1–64 (A–Z, a–z, 0–9, _, -)|ID · 1–64 (A–Z, a–z, 0–9, _, -)|المعرّف · 1–64 (A–Z, a–z, 0–9, _, -)|ID · 1–64 (A–Z, a–z, 0–9, _, -)|מזהה · 1–64 (A–Z, a–z, 0–9, _, -)|ID · 1–64 (A–Z, a–z, 0–9, _, -)|ID · 1–64 (A–Z, a–z, 0–9, _, -)|ID · 1–64 (A–Z, a–z, 0–9, _, -)",
	fileLimit:
		"1–500 recipients, up to 100 KiB|1–500 名收款人，最多 100 KiB|1–500 destinatarios, hasta 100 KiB|1–500 مستفيد، حتى 100 KiB|1 à 500 bénéficiaires, 100 KiB maximum|1–500 נמענים, עד 100 KiB|1–500 Empfänger, maximal 100 KiB|수취인 1~500명, 최대 100 KiB|受取人 1～500 件、最大 100 KiB",
	approvalFee:
		"Simulation succeeded. The fee exceeds the signing limit. Signing is blocked.|模拟成功。费用超过签名上限，无法签名。|Simulación correcta. La comisión supera el límite y bloquea la firma.|نجحت المحاكاة. تتجاوز الرسوم حد التوقيع لذلك تم حظره.|Simulation réussie. Les frais dépassent le plafond et bloquent la signature.|ההדמיה הצליחה. העמלה חורגת מהתקרה ולכן החתימה חסומה.|Simulation erfolgreich. Die Gebühr überschreitet das Limit. Signieren gesperrt.|시뮬레이션 성공. 수수료가 한도를 초과하여 서명이 차단되었습니다.|シミュレーション成功。手数料が上限を超えたため署名できません。",
	signingLimit:
		"Signing fee limit|签名费用上限|Límite de comisión para firmar|حد الرسوم للتوقيع|Plafond des frais de signature|תקרת עמלה לחתימה|Gebührenlimit für die Signatur|서명 수수료 한도|署名時の手数料上限",
	approvalMfa:
		"Sign in again with MFA and retry within 10 minutes.|请重新进行多因素登录并在10分钟内重试。|Vuelve a iniciar sesión con MFA e inténtalo en 10 minutos.|أعد تسجيل الدخول بالمصادقة متعددة العوامل وحاول خلال 10 دقائق.|Reconnectez-vous avec la MFA et réessayez dans les 10 minutes.|יש להתחבר מחדש עם אימות רב־שלבי ולנסות שוב תוך 10 דקות.|Mit MFA erneut anmelden und innerhalb von 10 Minuten erneut versuchen.|다단계 인증으로 다시 로그인하고 10분 이내에 재시도하세요.|多要素認証で再ログインし、10分以内に再試行してください。",
	approvalWallet:
		"Verify the trusted owner’s wallet in Workspace.|请在工作区验证受信任所有者的钱包。|Verifica la cartera del propietario autorizado en el espacio de trabajo.|تحقق من محفظة المالك الموثوق في مساحة العمل.|Vérifiez le portefeuille du propriétaire autorisé dans l’espace de travail.|יש לאמת את ארנק הבעלים המורשה בסביבת העבודה.|Wallet des autorisierten Inhabers im Arbeitsbereich verifizieren.|작업 공간에서 신뢰할 수 있는 소유자의 지갑을 인증하세요.|ワークスペースで承認された所有者のウォレットを確認してください。",
	approvalTrust:
		"Contract configuration could not be verified. Contact your administrator.|无法验证合约配置。请联系管理员。|No se pudo verificar la configuración del contrato. Contacta con el administrador.|تعذر التحقق من إعداد العقد. تواصل مع المسؤول.|Configuration du contrat non vérifiée. Contactez votre administrateur.|לא ניתן לאמת את הגדרות החוזה. יש לפנות למנהל המערכת.|Vertragskonfiguration nicht verifiziert. Administration kontaktieren.|계약 설정을 확인할 수 없습니다. 관리자에게 문의하세요.|コントラクト設定を確認できません。管理者にお問い合わせください。",
	approvalLock:
		"An approval is pending. Wait for it to expire before retrying.|已有待处理的审批。请等待过期后重试。|Hay una aprobación pendiente. Espera a que caduque.|هناك موافقة معلقة. انتظر انتهاء صلاحيتها قبل المحاولة.|Approbation en attente. Attendez son expiration avant de réessayer.|יש אישור בהמתנה. יש להמתין עד שיפוג ולנסות שוב.|Genehmigung ausstehend. Nach Ablauf erneut versuchen.|승인이 대기 중입니다. 만료 후 다시 시도하세요.|承認待ちです。有効期限が切れてから再試行してください。",
	approvalSchedule:
		"Frozen schedule verification failed. Stop and request a review.|冻结计划验证失败。请停止并申请复核。|No se pudo verificar el plan bloqueado. Solicita una revisión.|فشل التحقق من الجدول المجمد. توقف واطلب المراجعة.|Échec de vérification du plan figé. Demandez un examen.|אימות התוכנית הנעולה נכשל. יש לעצור ולבקש בדיקה.|Gesperrter Plan nicht verifiziert. Vorgang stoppen und Prüfung anfordern.|고정된 일정 검증 실패. 중단하고 검토를 요청하세요.|確定済み計画の検証に失敗しました。操作を中止し確認を依頼してください。",
	approvalRpc:
		"Stellar Testnet could not be verified. Try again later.|无法验证 Stellar 测试网，请稍后重试。|No se pudo verificar Stellar Testnet. Inténtalo más tarde.|تعذر التحقق من شبكة اختبار Stellar. حاول لاحقًا.|Vérification de Stellar Testnet impossible. Réessayez plus tard.|לא ניתן לאמת את רשת הבדיקה של Stellar. יש לנסות שוב מאוחר יותר.|Stellar Testnet konnte nicht verifiziert werden. Später erneut versuchen.|Stellar 테스트넷을 확인할 수 없습니다. 나중에 다시 시도하세요.|Stellar テストネットを確認できません。後でもう一度お試しください。",
	contractVerified:
		"Contract verified|合约已验证|Contrato verificado|تم التحقق من العقد|Contrat vérifié|החוזה אומת|Vertrag verifiziert|계약 검증 완료|コントラクト検証済み",
	contractUnverified:
		"Contract unverified|合约未验证|Contrato sin verificar|لم يتم التحقق من العقد|Contrat non vérifié|החוזה לא אומת|Vertrag nicht verifiziert|계약 미검증|コントラクト未検証",
	confirmed:
		"Confirmed on Testnet|已在测试网确认|Confirmado en Testnet|تم التأكيد على شبكة الاختبار|Confirmé sur Testnet|אושר ברשת הבדיקה|Im Testnet bestätigt|테스트넷에서 확인됨|テストネットで確認済み",
	feeXlm:
		"Maximum fee|最高费用|Comisión máxima|الرسوم القصوى|Frais maximums|עמלה מרבית|Maximale Gebühr|최대 수수료|手数料上限",
	expiresAt:
		"Expires (UTC)|到期时间 (UTC)|Caduca (UTC)|انتهاء الصلاحية (UTC)|Expiration (UTC)|תפוגה (UTC)|Ablauf (UTC)|만료 (UTC)|有効期限 (UTC)",
	dryRun:
		"Signing and submission require separate confirmations. After submission, check the ledger.|签名与提交需分别确认。提交后请检查账本。|Confirma la firma y el envío por separado. Después consulta el registro.|أكّد التوقيع والإرسال كلًا على حدة. تحقق من السجل بعد الإرسال.|Confirmez séparément la signature et l’envoi. Vérifiez ensuite le registre.|יש לאשר בנפרד את החתימה ואת השליחה. לאחר מכן בדקו את ספר החשבונות.|Signatur und Versand separat bestätigen. Danach das Ledger prüfen.|서명과 제출을 각각 확인하세요. 제출 후 원장을 확인하세요.|署名と送信は個別に確認してください。送信後に台帳を確認してください。",
	submitCommit:
		"Submit commitment to Testnet|提交承诺至测试网|Enviar compromiso a Testnet|إرسال الالتزام إلى شبكة الاختبار|Envoyer l’engagement sur Testnet|שליחת ההתחייבות לרשת הבדיקה|Verpflichtung ans Testnet senden|테스트넷에 약정 제출|テストネットにコミットメントを送信",
	ledgerPending:
		"RPC accepted the transaction. Checking the ledger…|RPC 已接受交易，正在检查账本…|RPC aceptó la transacción. Consultando el registro…|قبلت الخدمة المعاملة. جارٍ التحقق من السجل…|Transaction acceptée par le RPC. Vérification du registre…|העסקה התקבלה בשרת. בדיקת ספר החשבונות…|RPC hat die Transaktion angenommen. Ledger wird geprüft…|RPC가 거래를 접수했습니다. 원장 확인 중…|RPC が取引を受け付けました。台帳を確認中…",
	rpcRejected:
		"RPC declined submission. Check the ledger before retrying.|RPC 拒绝提交。重试前请检查账本。|RPC rechazó el envío. Consulta el registro antes de reintentar.|رُفض الإرسال. تحقق من السجل قبل إعادة المحاولة.|Envoi refusé par le RPC. Consultez le registre avant de réessayer.|השליחה נדחתה. בדקו את ספר החשבונות לפני ניסיון נוסף.|RPC hat den Versand abgelehnt. Vor erneutem Versuch Ledger prüfen.|RPC가 제출을 거부했습니다. 재시도 전에 원장을 확인하세요.|RPC が送信を拒否しました。再試行前に台帳を確認してください。",
	submissionRequested:
		"Submission requested|已请求提交|Envío solicitado|طُلب الإرسال|Envoi demandé|התבקשה שליחה|Versand angefordert|제출 요청됨|送信をリクエスト済み",
	localOnly:
		"Signature verified and saved. Nothing submitted.|签名已验证并保存，未提交。|Firma verificada y guardada. Sin envío.|تم التحقق من التوقيع وحفظه دون إرسال.|Signature vérifiée et enregistrée sans envoi.|החתימה אומתה ונשמרה ללא שליחה.|Signatur geprüft und gespeichert. Nichts gesendet.|서명 확인 및 저장 완료. 미제출 상태입니다.|署名を確認し保存しました。未送信です。",
	expiredApproval:
		"Expired without a commitment. Simulate again.|已过期且无承诺。请重新模拟。|Caducó sin compromiso. Simula de nuevo.|انتهت الصلاحية دون التزام. أعد المحاكاة.|Expiration sans engagement. Relancez la simulation.|פג התוקף ללא התחייבות. יש לדמות שוב.|Ohne Bestätigung abgelaufen. Erneut simulieren.|약정 없이 만료되었습니다. 다시 시뮬레이션하세요.|未確定のまま期限切れです。再度シミュレートしてください。",
	simulateCommit:
		"Simulate commitment|模拟承诺|Simular compromiso|محاكاة الالتزام|Simuler l’engagement|הדמיית התחייבות|Bestätigung simulieren|약정 시뮬레이션|コミットメントをシミュレート",
	signLocal:
		"Sign in Freighter|在 Freighter 中签名|Firmar en Freighter|التوقيع في Freighter|Signer dans Freighter|חתימה ב־Freighter|In Freighter signieren|Freighter에서 서명|Freighter で署名",
	checkLedger:
		"Check ledger|检查账本|Consultar registro|فحص السجل|Consulter le registre|בדיקת הספר|Ledger prüfen|원장 확인|台帳を確認",
	unresolved:
		"Ledger confirmation unavailable|暂无账本确认|Sin confirmación del registro|تأكيد السجل غير متاح|Confirmation du registre indisponible|אין אישור מהספר|Keine Ledger-Bestätigung verfügbar|원장 확인 불가|台帳の確認なし",
	approvalFailed:
		"Transaction failed|交易失败|Transacción fallida|فشلت المعاملة|Échec de la transaction|העסקה נכשלה|Transaktion fehlgeschlagen|거래 실패|取引失敗",
	approvalError:
		"Unable to verify. Check signer, recent MFA login and contract configuration.|无法验证。请检查签名者、近期 MFA 登录及合约配置。|Verifica el firmante, el inicio reciente con MFA y el contrato.|تعذر التحقق. راجع الموقّع وتسجيل الدخول الحديث بمصادقة متعددة العوامل وإعداد العقد.|Vérifiez le signataire, la connexion MFA récente et le contrat.|יש לבדוק את החותם, הכניסה האחרונה עם MFA והגדרות החוזה.|Signer, aktuelle MFA-Anmeldung und Vertrag prüfen.|서명자, 최근 MFA 로그인 및 계약 설정을 확인하세요.|署名者、直近の MFA ログインとコントラクト設定を確認してください。",
	...walletMessages,
	...publicMessages,
	...workspaceMessages,
	...accessMessages,
	clear:
		"Reset sample|重置示例|Restablecer muestra|إعادة ضبط المثال|Réinitialiser l’exemple|איפוס הדוגמה|Beispiel zurücksetzen|샘플 초기화|サンプルをリセット",
	excess: "Excess|超额|Exceso|الزيادة|Excédent|עודף|Überschuss|초과|超過",
	unlisted:
		"Unlisted|名单外|Fuera de lista|خارج القائمة|Hors liste|מחוץ לרשימה|Nicht gelistet|목록 외|リスト外",
	matched: "Matched|一致|Correcto|مطابق|Conforme|תואם|Korrekt|일치|一致",
	partial: "Partial|部分支付|Parcial|جزئي|Partiel|חלקי|Teilzahlung|일부|一部",
	overpaid:
		"Overpaid|多付|Pago excesivo|دفع زائد|Trop versé|תשלום יתר|Überzahlt|초과 지급|過払い",
	missing: "Missing|未收到|Ausente|مفقود|Manquant|חסר|Fehlt|누락|未着",
	wrong:
		"Wrong asset|资产错误|Activo incorrecto|أصل خاطئ|Actif incorrect|נכס שגוי|Falscher Vermögenswert|잘못된 자산|資産違い",
	compare:
		"Compare sample CSV|比较示例 CSV|Comparar CSV de muestra|مقارنة CSV التجريبي|Comparer le CSV exemple|השוואת CSV לדוגמה|Beispiel-CSV vergleichen|샘플 CSV 비교|サンプル CSV を比較",
	equal:
		"Same sample file|示例文件一致|Archivo idéntico|ملف مطابق|Fichier identique|קובץ זהה|Identische Datei|동일 파일|同一ファイル",
	login:
		"Sign in|登录|Iniciar sesión|تسجيل الدخول|Connexion|כניסה|Anmelden|로그인|ログイン",
	logout:
		"Sign out|退出|Salir|خروج|Déconnexion|יציאה|Abmelden|로그아웃|ログアウト",
	register:
		"Create account|注册|Crear cuenta|إنشاء حساب|Créer un compte|יצירת חשבון|Konto erstellen|회원 가입|アカウント作成",
	email:
		"Email|邮箱|Correo|البريد الإلكتروني|E-mail|דוא״ל|E-Mail|이메일|メール",
	password:
		"Password|密码|Contraseña|كلمة المرور|Mot de passe|סיסמה|Passwort|비밀번호|パスワード",
	code: "Verification code|验证码|Código|رمز التحقق|Code|קוד אימות|Prüfcode|인증 코드|認証コード",
	verify:
		"Verify email|验证邮箱|Verificar correo|تأكيد البريد|Vérifier l’adresse|אימות דוא״ל|E-Mail bestätigen|이메일 인증|メール確認",
	resend:
		"Resend code|重发|Reenviar|إعادة الإرسال|Renvoyer|שליחה חוזרת|Erneut senden|재전송|再送",
	recover:
		"Forgot password?|忘记密码？|¿Olvidaste tu contraseña?|نسيت كلمة المرور؟|Mot de passe oublié ?|שכחת סיסמה?|Passwort vergessen?|비밀번호 찾기|パスワードを忘れた場合",
	reset:
		"Reset password|重设密码|Restablecer contraseña|تغيير كلمة المرور|Réinitialiser|איפוס סיסמה|Passwort ändern|비밀번호 재설정|パスワード再設定",
	enroll:
		"Set up authenticator|设置验证器|Configurar autenticador|إعداد المصادقة|Configurer la double authentification|הגדרת אימות|Authenticator einrichten|인증 앱 설정|認証アプリ設定",
	setup:
		"Enter this key in your authenticator, then sign in with its code.|在验证器中输入密钥后用验证码登录。|Introduce la clave en la aplicación y accede con el código.|أدخل المفتاح في التطبيق ثم سجّل الدخول بالرمز.|Ajoutez la clé puis connectez-vous avec le code.|הוסיפו את המפתח והיכנסו עם הקוד.|Schlüssel eintragen und mit Code anmelden.|키를 등록한 후 코드로 로그인하세요.|キーを登録しコードでログインしてください。",
	sent: "Check your email for a code if eligible.|请查收验证码。|Revisa tu correo si procede.|تحقق من البريد إن أمكن.|Consultez votre messagerie si applicable.|בדקו את הדוא״ל אם רלוונטי.|Prüfen Sie ggf. Ihre E-Mails.|이메일을 확인하세요.|メールを確認してください。",
	done: "Saved|已保存|Guardado|تم الحفظ|Enregistré|נשמר|Gespeichert|저장됨|保存済み",
	workspace:
		"Workspace|工作区|Espacio|مساحة العمل|Espace|סביבת עבודה|Arbeitsbereich|작업 공간|ワークスペース",
	campaigns:
		"Campaigns|活动|Campañas|الحملات|Campagnes|קמפיינים|Kampagnen|캠페인|キャンペーン",
	team: "Team|团队|Equipo|الفريق|Équipe|צוות|Team|팀|チーム",
	activity:
		"Activity|动态|Actividad|النشاط|Activité|פעילות|Aktivität|활동|履歴",
	onboarding:
		"Organizations|组织|Organizaciones|المؤسسات|Organisations|ארגונים|Organisationen|조직|組織",
	create:
		"Create organization|创建组织|Crear organización|إنشاء مؤسسة|Créer une organisation|יצירת ארגון|Organisation erstellen|조직 만들기|組織を作成",
	display: "Your name|姓名|Tu nombre|اسمك|Votre nom|שמך|Ihr Name|이름|氏名",
	name: "Name|名称|Nombre|الاسم|Nom|שם|Name|이름|名称",
	kind: "Organization type|组织类型|Tipo de organización|نوع المؤسسة|Type d’organisation|סוג ארגון|Organisationstyp|조직 유형|組織種別",
	invite: "Invite|邀请|Invitar|دعوة|Inviter|הזמנה|Einladen|초대|招待",
	join: "Accept invitation|接受邀请|Aceptar invitación|قبول الدعوة|Accepter|קבלת הזמנה|Einladung annehmen|초대 수락|招待を受ける",
	token:
		"Private invitation code|私人邀请码|Código privado|رمز الدعوة الخاص|Code privé|קוד הזמנה פרטי|Privater Einladungscode|비공개 초대 코드|招待コード",
	owner:
		"Owner|所有者|Propietario|المالك|Propriétaire|בעלים|Inhaber|소유자|所有者",
	reviewer:
		"Reviewer|审核员|Revisor|المراجع|Réviseur|בודק|Prüfer|검토자|確認者",
	distributor:
		"Distributor|分发者|Distribuidor|الموزع|Distributeur|מפיץ|Verteiler|배포자|配布者",
	assign:
		"Assign role|分配角色|Asignar rol|تعيين الدور|Attribuer|שיוך תפקיד|Rolle zuweisen|역할 지정|役割変更",
	revoke:
		"Remove access|撤销权限|Revocar acceso|إلغاء الوصول|Révoquer|הסרת גישה|Zugriff entziehen|권한 해제|アクセス解除",
	cancel: "Cancel|取消|Cancelar|إلغاء|Annuler|ביטול|Abbrechen|취소|取消",
	profile:
		"Edit organization|编辑组织|Editar organización|تعديل المؤسسة|Modifier|עריכת ארגון|Organisation ändern|조직 수정|組織を編集",
	new: "New campaign|新建活动|Nueva campaña|حملة جديدة|Nouvelle campagne|קמפיין חדש|Neue Kampagne|새 캠페인|新規キャンペーン",
	draft: "Draft|草稿|Borrador|مسودة|Brouillon|טיוטה|Entwurf|초안|下書き",
	review:
		"In review|审核中|En revisión|قيد المراجعة|En révision|בבדיקה|In Prüfung|검토 중|確認中",
	sender:
		"Source wallet|来源钱包|Cuenta de origen|محفظة المصدر|Compte source|ארנק מקור|Quellkonto|출금 지갑|送信元",
	budget: "Budget|预算|Presupuesto|الميزانية|Budget|תקציב|Budget|예산|予算",
	deadline:
		"Deadline|截止时间|Fecha límite|الموعد النهائي|Échéance|מועד אחרון|Frist|기한|期限",
	template:
		"Download blank CSV template|下载空白 CSV 模板|Descargar plantilla CSV en blanco|تنزيل قالب CSV فارغ|Télécharger le modèle CSV vierge|הורדת תבנית CSV ריקה|Leere CSV-Vorlage herunterladen|빈 CSV 양식 다운로드|空の CSV テンプレートをダウンロード",
	preview:
		"Save and preview|保存并预览|Guardar y revisar|حفظ ومعاينة|Enregistrer et voir|שמירה ותצוגה|Speichern und prüfen|저장 및 미리보기|保存して確認",
	submit:
		"Freeze for owner review|冻结并提交审核|Bloquear para revisión|تثبيت للمراجعة|Figer pour révision|נעילה לבדיקה|Zur Prüfung sperren|검토용 잠금|確認のため固定",
	approval:
		"Owner review|所有者审核|Revisión del propietario|مراجعة المالك|Examen du propriétaire|בדיקת בעלים|Eigentümerprüfung|소유자 검토|所有者の確認",
	unsigned:
		"Unsigned · No on-chain approval|未签名 · 未链上批准|Sin firma ni aprobación en cadena|غير موقّع · لا اعتماد على الشبكة|Non signé · Aucune validation sur chaîne|ללא חתימה או אישור ברשת|Unsigniert · Keine On-Chain-Freigabe|미서명 · 온체인 승인 없음|未署名・オンチェーン承認なし",
	rows: "Recipients|收款人|Destinatarios|المستلمون|Destinataires|נמענים|Empfänger|수취인|受取人",
	history:
		"Versions|版本|Versiones|الإصدارات|Versions|גרסאות|Versionen|버전|バージョン",
	search: "Search|搜索|Buscar|بحث|Rechercher|חיפוש|Suchen|검색|検索",
	empty:
		"No records yet|暂无记录|Sin registros|لا سجلات|Aucun résultat|אין רשומות|Keine Einträge|기록 없음|記録なし",
	error:
		"Unavailable. Check configuration or try again.|服务不可用，请检查配置。|No disponible. Revisa la configuración.|غير متاح. تحقق من الإعدادات.|Indisponible. Vérifiez la configuration.|לא זמין. בדקו הגדרות.|Nicht verfügbar. Einstellungen prüfen.|설정을 확인하세요.|設定をご確認ください。",
	denied:
		"Access denied. Sign in again with MFA.|无权访问，请用多重验证登录。|Acceso denegado. Usa MFA.|الدخول مرفوض. استخدم التحقق المتعدد.|Accès refusé. Utilisez MFA.|אין גישה. התחברו עם MFA.|Zugriff verweigert. Mit MFA anmelden.|MFA로 다시 로그인하세요.|MFA で再ログインしてください。",
	invalid:
		"Check the input and try again.|请检查输入。|Revisa los datos.|تحقق من البيانات.|Vérifiez les données.|בדקו את הקלט.|Eingaben prüfen.|입력을 확인하세요.|入力を確認してください。",
	retry:
		"Retry|重试|Reintentar|إعادة المحاولة|Réessayer|ניסיון חוזר|Erneut versuchen|재시도|再試行",
	demo: "Sample audit|示例审计|Auditoría de muestra|تدقيق تجريبي|Exemple d’audit|דוגמת ביקורת|Beispielprüfung|샘플 감사|サンプル監査",
	simulation:
		"Simulation|模拟|Simulación|محاكاة|Simulation|הדמיה|Simulation|시뮬레이션|シミュレーション",
	sentX: "Sent|已发送|Enviado|المرسل|Envoyé|נשלח|Gesendet|송금|送金額",
	credited:
		"Credited|已计入|Acreditado|المحتسب|Crédité|זוכה|Angerechnet|인정액|充当額",
	outstanding:
		"Outstanding|未支付|Pendiente|المتبقي|Restant|יתרה|Offen|미지급|未払い",
	subject:
		"Proof Behind|每一份承诺|Cada promesa|وراء كل وعد|À chaque promesse,|מאחורי כל הבטחה|Für jedes Versprechen|모든 약속에는|すべての約束に、",
	promise:
		"Every Promise|都有凭证|tiene su prueba|دليل|sa preuve|יש הוכחה|ein Beleg|증거가 있습니다|確かな証を",
};
export function translate(lang: string) {
	const i = Math.max(0, (locales as readonly string[]).indexOf(lang));
	return (key: string) =>
		Object.hasOwn(rows, key)
			? rows[key as keyof typeof rows].split("|")[i] || key
			: key;
}
