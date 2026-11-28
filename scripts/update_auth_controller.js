const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../../server/src/Controllers/AuthController.php');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Change default nickname in register
content = content.replace(
  "if (!$nickname) {\n            $nickname = '学员_' . substr(md5($username), 0, 6);\n        }",
  "if (!$nickname) {\n            $nickname = $username;\n        }"
);

// 2. Change miniLogin default nickname
content = content.replace(
  "':nickname' => '学员_' . substr($openid, -6),",
  "':nickname' => '用户_' . substr($openid, -6),"
);
content = content.replace(
  "'nickname' => '学员_' . substr($openid, -6),",
  "'nickname' => '用户_' . substr($openid, -6),"
);

// 3. Remove "学员 / 管理员通用" comment
content = content.replace(" * 用户名 + 密码登录 (学员 / 管理员通用)", " * 用户名 + 密码登录 (用户 / 管理员通用)");

// 4. Add updatePassword method before the last closing brace
const passwordMethod = `
    /**
     * 修改密码
     */
    public function updatePassword(int $userId, array $body): array {
        $oldPassword = trim($body['old_password'] ?? '');
        $newPassword = trim($body['new_password'] ?? '');

        if (strlen($newPassword) < 6) {
            return ['code' => 400, 'message' => '新密码长度至少需要 6 位', 'data' => null];
        }

        $stmt = $this->db->prepare('SELECT \`password_hash\` FROM \`users\` WHERE \`id\` = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            return ['code' => 404, 'message' => '用户不存在', 'data' => null];
        }

        if (!empty($user['password_hash'])) {
            if (!$oldPassword || !password_verify($oldPassword, $user['password_hash'])) {
                return ['code' => 400, 'message' => '原密码输入不正确', 'data' => null];
            }
        }

        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        $update = $this->db->prepare('UPDATE \`users\` SET \`password_hash\` = :h WHERE \`id\` = :id');
        $update->execute([':h' => $hash, ':id' => $userId]);

        return ['code' => 200, 'message' => '密码修改成功', 'data' => null];
    }
}
`;

const lastBraceIndex = content.lastIndexOf('}');
if (lastBraceIndex !== -1) {
  content = content.slice(0, lastBraceIndex) + passwordMethod;
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('AuthController.php updated successfully!');
