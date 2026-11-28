const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../../server/src/Controllers/AdminController.php');
let content = fs.readFileSync(filePath, 'utf8');

// Replace all occurrences of 学员 with 用户
content = content.replace(/学员/g, '用户');

const additionalMethods = `
    /**
     * 手动新增用户 (管理员权限)
     */
    public function createUser(array $body): array {
        $username = trim($body['username'] ?? '');
        $password = trim($body['password'] ?? '');
        $nickname = trim($body['nickname'] ?? '');
        $role     = in_array($body['role'] ?? '', ['user', 'admin']) ? $body['role'] : 'user';

        if (strlen($username) < 3 || strlen($username) > 32) {
            return ['code' => 400, 'message' => '用户名长度需在 3-32 个字符之间', 'data' => null];
        }
        if (strlen($password) < 6) {
            return ['code' => 400, 'message' => '初始密码长度不能少于 6 位', 'data' => null];
        }

        $stmt = $this->db->prepare('SELECT \`id\` FROM \`users\` WHERE \`username\` = :u LIMIT 1');
        $stmt->execute([':u' => $username]);
        if ($stmt->fetch()) {
            return ['code' => 400, 'message' => '该用户名已被使用，请更换', 'data' => null];
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $nick = $nickname ?: $username;

        $ins = $this->db->prepare('
            INSERT INTO \`users\` (\`username\`, \`password_hash\`, \`nickname\`, \`role\`, \`status\`)
            VALUES (:u, :p, :n, :r, "normal")
        ');
        $ins->execute([
            ':u' => $username,
            ':p' => $hash,
            ':n' => $nick,
            ':r' => $role,
        ]);

        return ['code' => 200, 'message' => '用户创建成功', 'data' => ['id' => (int)$this->db->lastInsertId()]];
    }

    /**
     * 删除指定用户及关联的学习进度 (管理员权限)
     */
    public function deleteUser(array $body): array {
        $targetId = (int)($body['user_id'] ?? 0);
        if ($targetId <= 1) {
            return ['code' => 400, 'message' => '系统初始管理员账号不允许删除', 'data' => null];
        }

        $this->db->prepare('DELETE FROM \`user_studies\` WHERE \`user_id\` = :id')->execute([':id' => $targetId]);
        $this->db->prepare('DELETE FROM \`users\` WHERE \`id\` = :id')->execute([':id' => $targetId]);

        return ['code' => 200, 'message' => '用户及其学习记录已彻底删除', 'data' => null];
    }

    /**
     * 获取指定用户的完整学习详情
     */
    public function getUserDetail(int $userId): array {
        $stmt = $this->db->prepare('
            SELECT u.\`id\`, u.\`username\`, u.\`nickname\`, u.\`avatar\`, u.\`role\`, u.\`status\`, u.\`openid\`, u.\`created_at\`, u.\`last_login_at\`,
                   s.\`dict_id\`, s.\`study_index\`, s.\`wrong_words\`, s.\`collect_words\`, s.\`fsrs_data\`, s.\`updated_at\` AS \`last_sync_at\`
            FROM \`users\` u
            LEFT JOIN \`user_studies\` s ON u.\`id\` = s.\`user_id\`
            WHERE u.\`id\` = :id
            LIMIT 1
        ');
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            return ['code' => 404, 'message' => '用户不存在', 'data' => null];
        }

        $wrongList = json_decode($user['wrong_words'] ?? '[]', true) ?: [];
        $collectList = json_decode($user['collect_words'] ?? '[]', true) ?: [];
        $fsrsMap = json_decode($user['fsrs_data'] ?? '{}', true) ?: [];

        return [
            'code'    => 200,
            'message' => 'success',
            'data'    => [
                'user' => [
                    'id'            => (int)$user['id'],
                    'username'      => $user['username'],
                    'nickname'      => $user['nickname'],
                    'avatar'        => $user['avatar'],
                    'role'          => $user['role'],
                    'status'        => $user['status'],
                    'openid'        => $user['openid'],
                    'created_at'    => $user['created_at'],
                    'last_login_at' => $user['last_login_at'],
                    'last_sync_at'  => $user['last_sync_at'],
                ],
                'study' => [
                    'dict_id'       => $user['dict_id'] ?? '暂未开启',
                    'study_index'   => (int)($user['study_index'] ?? 0),
                    'wrong_count'   => count($wrongList),
                    'collect_count' => count($collectList),
                    'fsrs_count'    => count($fsrsMap),
                ]
            ],
        ];
    }
}
`;

const lastBraceIndex = content.lastIndexOf('}');
if (lastBraceIndex !== -1) {
  content = content.slice(0, lastBraceIndex) + additionalMethods;
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('AdminController.php updated successfully!');
